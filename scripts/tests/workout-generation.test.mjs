import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { readFileSync } from 'node:fs'
import net from 'node:net'
import { test } from 'node:test'
import ts from 'typescript'

function load(
  file,
  deps = {},
  fetch = () => {
    throw new Error('Unexpected request')
  },
  env = {}
) {
  const code = ts.transpileModule(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  new Function('exports', 'require', 'fetch', 'process', code)(exports, (id) => deps[id], fetch, {
    env,
  })
  return exports
}
const shared = load('lib/class-training.ts')
const deps = {
  'node:crypto': crypto,
  '@/lib/class-training': shared,
  '@/lib/onboarding/model': load('lib/onboarding/model.ts'),
}
const input = {
  sport: 'swimming',
  goal: 'Resistencia',
  minutes: 30,
  text: '300 m libre, 20 x 50 crol salida cada 1 minuto, 4 x200 combinado individual y 400 afloje',
}
const swim = (exercise, repetitions, distanceMeters) => ({
  sport: 'swimming',
  exercise,
  repetitions,
  distanceMeters,
  durationSeconds: null,
  zone: null,
  material: null,
  timing: 'none',
  intervalSeconds: null,
})
const block = (...series) => ({ repetitions: 1, series })
const plan = {
  warmup: block(swim('Libre', 1, 300)),
  main: block(
    { ...swim('Crol', 20, 50), timing: 'interval', intervalSeconds: 60 },
    swim('Combinado individual', 4, 200)
  ),
  cooldown: block(swim('Afloje', 1, 400)),
}
const completed = (value) =>
  Response.json({
    status: 'completed',
    output: [
      { type: 'reasoning' },
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] },
    ],
  })
test('structured workout preserves both main sets and distinguishes starts from rest', async () => {
  const api = load('lib/server/workout-generation.ts', deps, async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    const body = JSON.parse(init.body)
    assert.equal(body.store, false)
    assert.equal(body.text.format.strict, true)
    const variants = body.text.format.schema.properties.main.properties.series.items.anyOf
    for (const { properties: fields } of variants) {
      const measures = [fields.distanceMeters, fields.durationSeconds].filter(
        (x) => x.type === 'integer'
      )
      assert.equal(measures.length, fields.timing.enum.includes('pause') ? 0 : 1)
      assert.equal(
        fields.intervalSeconds.type,
        fields.timing.enum.includes('none') ? 'null' : 'integer'
      )
    }
    assert.deepEqual(JSON.parse(body.input), input)
    return completed(plan)
  })
  const training = await api.generateWorkout(
    api.workoutInstructions({ ...input, userId: 'ignore', email: 'ignore' }),
    'test'
  )
  assert.equal(
    training.reduce((n, b) => n + shared.blockDistance(b), 0),
    2500
  )
  assert.equal(training[1].series.length, 2)
  assert.equal(training[1].series[0].intervalType, 'interval')
  assert.equal(training[1].series[0].interval, '1:00')
  assert.equal(shared.blockDuration(training[1]).complete, false)
  assert.equal(shared.seriesDurationSeconds(training[1].series[0]), 1200)
  assert.equal(api.workoutInstructions({ ...input, minutes: 0 }), null)
  assert.equal(api.workoutInstructions({ ...input, text: 'x'.repeat(601) }), null)
})
test('reject incomplete, refused and invalid proposals', async () => {
  for (const response of [
    Response.json({ status: 'incomplete' }),
    Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'refusal' }] }],
    }),
    completed({ ...plan, main: block(swim('Crol', 0, 50)) }),
    completed({ ...plan, main: block() }),
  ]) {
    const api = load('lib/server/workout-generation.ts', deps, async () => response)
    await assert.rejects(api.generateWorkout(input, 'test'))
  }
})
test('generation requires authentication, configured credentials and available quota', async () => {
  const env = {}
  let loggedIn = false,
    usage,
    calls = 0
  const api = load('lib/server/workout-generation.ts', deps, async () => {
    calls++
    return completed(plan)
  })
  const route = load(
    'app/api/training/generate/route.ts',
    {
      'node:crypto': crypto,
      '@/lib/server/athlete-training-access': {
        requireAthleteTrainingAccess: async () =>
          loggedIn ? { uid: 'athlete' } : { response: new Response(null, { status: 401 }) },
      },
      '@/lib/server/workout-generation': api,
      '@/lib/server/firebase-admin': {
        adminDb: {
          collection: () => ({ doc: (id) => id }),
          runTransaction: (fn) =>
            fn({
              get: async () => ({ data: () => usage }),
              set: (_, value) => {
                usage = value
              },
            }),
        },
      },
    },
    undefined,
    env
  )
  const post = async () =>
    (await route.POST({ headers: new Headers(), json: async () => input })).status
  assert.equal(await post(), 401)
  loggedIn = true
  assert.equal(await post(), 503)
  env.OPENAI_API_KEY = 'test'
  assert.equal(await post(), 200)
  assert.equal(await post(), 429)
  assert.equal(calls, 1)
})

test('daily usage counts successes, rejects the second, isolates accounts and renews at midnight in Mexico City', async () => {
  const records = new Map()
  const env = { OPENAI_API_KEY: 'test', VERCEL: '1', OTP_SECRET: 'test' }
  let failed = true
  let now = Date.parse('2026-12-29T05:55:00Z')
  const original = Date.now
  Date.now = () => now
  try {
    const route = load(
      'app/api/training/generate/route.ts',
      {
        'node:crypto': crypto,
        'node:net': net,
        '@/lib/server/athlete-training-access': {
          requireAthleteTrainingAccess: async () => ({ uid: 'user' }),
        },
        '@/lib/server/workout-generation': {
          workoutInstructions: (x) => x,
          generateWorkout: async () => {
            if (failed) throw Error('test')
            return []
          },
        },
        '@/lib/server/firebase-admin': {
          adminDb: {
            collection: () => ({
              doc: (id) => ({ id, get: async () => ({ data: () => records.get(id) }) }),
            }),
            runTransaction: (fn) =>
              fn({
                get: async ({ id }) => ({ data: () => records.get(id) }),
                set: ({ id }, data) => records.set(id, data),
              }),
          },
        },
      },
      undefined,
      env
    )
    const id = crypto.randomUUID()
    const post = (guest = id, ip = '2001:db8::1') => {
      now += 6000
      return route.POST({
        headers: new Headers(
          guest ? { 'x-nadamas-guest': guest, 'x-vercel-forwarded-for': ip } : {}
        ),
        json: async () => input,
      })
    }
    assert.equal((await post('invalid')).status, 403)
    assert.equal((await post()).status, 502)
    const quota = async () =>
      (
        await (
          await route.GET({
            headers: new Headers({ 'x-nadamas-guest': id, 'x-vercel-forwarded-for': '127.0.0.1' }),
          })
        ).json()
      ).remaining
    assert.equal(await quota(), 1)
    failed = false
    assert.equal((await (await post()).json()).remaining, 0)
    assert.equal(await quota(), 0)
    assert.equal((await (await post(id, '127.0.0.1')).json()).code, 'daily_limit')
    assert.equal((await (await post(null)).json()).remaining, 0)
    for (let i = 0; i < 11; i++)
      assert.equal((await post(crypto.randomUUID(), '2001:db8::2')).status, 200)
    assert.equal((await post(crypto.randomUUID())).status, 429)
    now = Date.parse('2026-12-29T06:00:00Z')
    assert.equal(await quota(), 1)
    assert.equal((await (await post(id, '127.0.0.1')).json()).remaining, 0)
    assert.equal((await (await post(null)).json()).remaining, 0)
  } finally {
    Date.now = original
  }
})
