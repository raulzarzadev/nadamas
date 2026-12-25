export const seriesSports = ['cycling', 'running', 'swimming', 'triathlon'] as const

export interface ClassTrainingSeries {
  kind?: 'pause'
  sport?: (typeof seriesSports)[number]
  id: string
  repetitions: number
  distanceMeters: number | null
  durationSeconds?: number | null
  intervalType?: 'interval' | 'rest'
  zone?: 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5'
  exercise: string
  material?: string
  interval: string
}

export interface ClassTrainingBlock {
  id: string
  // Optional coach label; the UI falls back to "Bloque N".
  title?: string
  observations?: string
  repetitions: number
  series: ClassTrainingSeries[]
}

const defaultTitles = ['Calentamiento', 'Enfoque', 'Afloje']

export function defaultTrainingBlocks(newId: () => string): ClassTrainingBlock[] {
  return defaultTitles.map((title) => ({ id: newId(), title, repetitions: 1, series: [] }))
}

export function isUnusedDefaultBlock(block: ClassTrainingBlock) {
  return (
    !block.series.length &&
    defaultTitles.includes(block.title ?? '') &&
    block.repetitions === 1 &&
    !block.observations?.trim()
  )
}

/** Preserve workouts created with the original free-text editor. */
function legacySeries(line: string, id: string): ClassTrainingSeries {
  const match = line.trim().match(/^(\d+)\s*[x×]\s*(\d+)\s*m?\s*(.*)$/i)
  const description = match?.[3] || line.trim()
  const separator = description.lastIndexOf(' a ')
  return {
    id,
    repetitions: match ? Number(match[1]) : 1,
    distanceMeters: match ? Number(match[2]) : null,
    exercise: separator >= 0 ? description.slice(0, separator) : description,
    interval: separator >= 0 ? description.slice(separator + 3) : '',
  }
}

export function normalizeClassTraining(value: unknown): ClassTrainingBlock[] | null {
  if (!Array.isArray(value) || value.length > 20) return null
  const blocks: ClassTrainingBlock[] = []
  const ids = new Set<string>()
  for (const block of value) {
    if (
      !block ||
      typeof block !== 'object' ||
      typeof block.id !== 'string' ||
      !/^[\w-]{1,80}$/.test(block.id) ||
      ids.has(block.id) ||
      !Number.isInteger(block.repetitions) ||
      block.repetitions < 1 ||
      block.repetitions > 99 ||
      !Array.isArray(block.series) ||
      block.series.length > 30 ||
      (block.title !== undefined && (typeof block.title !== 'string' || block.title.length > 60)) ||
      (block.observations !== undefined &&
        (typeof block.observations !== 'string' || block.observations.length > 2000))
    )
      return null
    // Blocks are created empty in the editor; drop the ones left without series.
    if (!block.series.length) continue
    const series: ClassTrainingSeries[] = []
    const seriesIds = new Set<string>()
    for (const [index, raw] of block.series.entries()) {
      if (typeof raw === 'string' && raw.length > 300) return null
      const item = typeof raw === 'string' ? legacySeries(raw, `legacy-${index}`) : raw
      if (
        !item ||
        typeof item !== 'object' ||
        (item.kind !== undefined && item.kind !== 'pause') ||
        (item.kind === 'pause' &&
          (!/^\d{1,3}:[0-5]\d$/.test(item.interval) || !item.interval.replace(/[:0]/g, ''))) ||
        typeof item.id !== 'string' ||
        !/^[\w-]{1,80}$/.test(item.id) ||
        seriesIds.has(item.id) ||
        !Number.isInteger(item.repetitions) ||
        item.repetitions < 1 ||
        item.repetitions > 999 ||
        (item.distanceMeters !== null &&
          (!Number.isInteger(item.distanceMeters) ||
            item.distanceMeters < 1 ||
            item.distanceMeters > 100000)) ||
        (item.durationSeconds != null &&
          (!Number.isInteger(item.durationSeconds) ||
            item.durationSeconds < 1 ||
            item.durationSeconds > 59999)) ||
        (item.sport !== undefined &&
          (item.kind === 'pause' || !seriesSports.includes(item.sport))) ||
        (item.zone !== undefined && !['Z1', 'Z2', 'Z3', 'Z4', 'Z5'].includes(item.zone)) ||
        (item.intervalType !== undefined &&
          item.intervalType !== 'interval' &&
          item.intervalType !== 'rest') ||
        // Technique is optional (a series can be just "4 × 100 m").
        typeof item.exercise !== 'string' ||
        item.exercise.length > 200 ||
        (item.material !== undefined &&
          (typeof item.material !== 'string' || item.material.length > 120)) ||
        typeof item.interval !== 'string' ||
        item.interval.length > 80
      )
        return null
      seriesIds.add(item.id)
      series.push({
        id: item.id,
        ...(item.kind === 'pause' ? { kind: 'pause' as const } : {}),
        repetitions: item.repetitions,
        distanceMeters: item.distanceMeters,
        ...(item.durationSeconds != null ? { durationSeconds: item.durationSeconds } : {}),
        ...(item.sport ? { sport: item.sport } : {}),
        ...(item.zone ? { zone: item.zone as ClassTrainingSeries['zone'] } : {}),
        ...(item.intervalType
          ? { intervalType: item.intervalType as ClassTrainingSeries['intervalType'] }
          : {}),
        exercise: item.exercise.trim(),
        material: item.material?.trim() || '',
        interval: item.interval.trim(),
      })
    }
    ids.add(block.id)
    const title = typeof block.title === 'string' ? block.title.trim() : ''
    blocks.push({
      id: block.id,
      ...(title ? { title } : {}),
      ...(block.observations?.trim() ? { observations: block.observations.trim() } : {}),
      repetitions: block.repetitions,
      series,
    })
  }
  return blocks
}

export function seriesDurationSeconds(series: ClassTrainingSeries): number | null {
  const match = series.interval.trim().match(/^(\d+):([0-5]\d)$/)
  const isRest = (series.intervalType ?? (series.durationSeconds ? 'rest' : 'interval')) === 'rest'
  if (isRest && series.kind !== 'pause') {
    if (!series.durationSeconds) return null
    const rest = match ? Number(match[1]) * 60 + Number(match[2]) : 0
    return series.durationSeconds * series.repetitions + rest * (series.repetitions - 1)
  }
  if (!match) return series.durationSeconds ? series.durationSeconds * series.repetitions : null
  const seconds = Number(match[1]) * 60 + Number(match[2])
  if (!seconds) return null
  return seconds * (series.kind === 'pause' ? 1 : series.repetitions)
}

export function blockDuration(block: ClassTrainingBlock) {
  const durations = block.series.map(seriesDurationSeconds)
  return {
    seconds:
      durations.reduce<number>((total, duration) => total + (duration ?? 0), 0) * block.repetitions,
    complete: durations.length > 0 && durations.every((duration) => duration !== null),
  }
}

export function formatTrainingDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = String(seconds % 60).padStart(2, '0')
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}`
    : `${minutes}:${remainder}`
}

export function workoutDuration(blocks: ClassTrainingBlock[]) {
  const durations = blocks.map(blockDuration)
  return {
    seconds: durations.reduce((sum, duration) => sum + duration.seconds, 0),
    complete: durations.length > 0 && durations.every((duration) => duration.complete),
  }
}

export function formatTrainingDistance(meters: number) {
  return `${new Intl.NumberFormat('es-MX').format(meters).replace(/,/g, '.')} m`
}

export function blockDistance(block: ClassTrainingBlock) {
  return (
    block.series.reduce(
      (total, series) =>
        total + (series.kind === 'pause' ? 0 : (series.distanceMeters ?? 0) * series.repetitions),
      0
    ) * block.repetitions
  )
}

export function formatTrainingSummaryDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} h`
}

export function formatSeriesDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
