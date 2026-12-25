import { createHmac, randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import { requireAthleteTrainingAccess } from '@/lib/server/athlete-training-access'
import { adminDb } from '@/lib/server/firebase-admin'
import { generateWorkout, workoutInstructions } from '@/lib/server/workout-generation'

export const runtime = 'nodejs'
export const maxDuration = 60
const limit = 1
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
function weekOf(now: number) {
  const date = new Date(`${calendar.format(now)}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

function guestKeys(request: Request, id: string) {
  const secret = process.env.OTP_SECRET
  const ip = process.env.VERCEL
    ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()
    : process.env.NODE_ENV === 'development'
      ? '127.0.0.1'
      : null
  if (
    !secret ||
    !ip ||
    !isIP(ip) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  )
    return null
  const key = (value: string) =>
    createHmac('sha256', secret).update(`workout-guest:${value}`).digest('hex')
  // Group IPv6 clients by /64 to bound installation resets on a single network.
  const network = isIP(ip) === 6 ? new URL(`http://[${ip}]/`).hostname.slice(1, -1) : ip
  const [left, right] = network.split('::')
  const prefix =
    right === undefined
      ? left.split(':')
      : left
          .split(':')
          .filter(Boolean)
          .concat(
            Array(
              8 - left.split(':').filter(Boolean).length - right.split(':').filter(Boolean).length
            ).fill('0'),
            right.split(':').filter(Boolean)
          )
  return [
    { id: key(id.toLowerCase()), max: limit },
    { id: key(prefix.slice(0, 4).join(':')), max: 12 },
  ]
}

type Bucket = { id: string; max: number }
function dailyCount(data: FirebaseFirestore.DocumentData | undefined, day: string) {
  if (!data) return 0
  // Honor today's successful requests from the previous weekly counter.
  return data.day === day || (!data.day && data.week && calendar.format(data.last) === day)
    ? Number(data.count)
    : 0
}

async function reserve(buckets: Bucket[]) {
  const refs = buckets.map((b) => adminDb.collection('workoutGenerationUsage').doc(b.id))
  const token = randomUUID()
  const now = Date.now()
  const week = weekOf(now)
  const day = calendar.format(now)
  const result = await adminDb.runTransaction(async (tx) => {
    const snapshots = await Promise.all(refs.map((ref) => tx.get(ref)))
    const rows = snapshots.map((snapshot, i) => {
      const data = snapshot.data()
      const count = i === 0 ? dailyCount(data, day) : data?.week === week ? Number(data.count) : 0
      return {
        count,
        last: data?.last ?? 0,
        pending: data?.pending,
      }
    })
    if (rows[0].count >= limit) return 'daily_limit'
    if (
      rows.some(
        (r, i) =>
          r.count >= buckets[i].max || now - r.last < 5000 || (r.pending && now - r.last < 75000)
      )
    )
      return 'try_later'
    refs.forEach((ref, i) => {
      tx.set(ref, {
        ...(i === 0 ? { day } : { week }),
        count: rows[i].count,
        last: now,
        pending: token,
      })
    })
    return 'reserved'
  })
  if (result !== 'reserved') return { code: result }
  // A timed-out request releases its slot on expiry without charging the user.
  return {
    code: result,
    settle: async (success: boolean) =>
      adminDb.runTransaction(async (tx) => {
        const rows = await Promise.all(refs.map((ref) => tx.get(ref)))
        if (rows.some((row) => row.data()?.pending !== token))
          throw new Error('RESERVATION_EXPIRED')
        const counts = rows.map((row) => Number(row.data()?.count) + Number(success))
        refs.forEach((ref, i) => {
          tx.set(ref, {
            ...(i === 0 ? { day } : { week }),
            count: counts[i],
            last: now,
            pending: null,
          })
        })
        return limit - counts[0]
      }),
  }
}

async function resolveBuckets(request: Request) {
  const guest = request.headers.get('x-nadamas-guest')
  let buckets: Bucket[]
  if (guest && !request.headers.has('authorization')) {
    const keys = guestKeys(request, guest)
    if (!keys) return Response.json({ code: 'guest_unavailable' }, { status: 403 })
    buckets = keys
  } else {
    const access = await requireAthleteTrainingAccess(request)
    if (access.response) return access.response
    buckets = [{ id: `account-${access.uid}`, max: limit }]
  }
  return buckets
}

export async function GET(request: Request) {
  const buckets = await resolveBuckets(request)
  if (!Array.isArray(buckets)) return buckets
  const snapshot = await adminDb.collection('workoutGenerationUsage').doc(buckets[0].id).get()
  const day = calendar.format(Date.now())
  return Response.json(
    { remaining: Math.max(0, limit - dailyCount(snapshot.data(), day)) },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}

export async function POST(request: Request) {
  const buckets = await resolveBuckets(request)
  if (!Array.isArray(buckets)) return buckets
  const input = workoutInstructions(await request.json().catch(() => null))
  if (!input)
    return Response.json(
      { error: 'Revisa el deporte, el objetivo y los minutos.' },
      { status: 400 }
    )
  const key = process.env.OPENAI_API_KEY
  if (!key) return Response.json({ error: 'El asistente aún no está disponible.' }, { status: 503 })
  try {
    const reservation = await reserve(buckets)
    if (!reservation.settle) return Response.json({ code: reservation.code }, { status: 429 })
    const training = await generateWorkout(input, key).catch(async (error) => {
      await reservation.settle(false)
      throw error
    })
    const remaining = await reservation.settle(true)
    return Response.json(
      { training, remaining },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  } catch {
    return Response.json(
      { error: 'No pudimos generar la propuesta. Inténtalo de nuevo.' },
      { status: 502 }
    )
  }
}
