// Keep the original swimmer key for existing accounts and older clients.
export const sports = {
  swimming: 'Natación',
  running: 'Carrera',
  cycling: 'Ciclismo',
  triathlon: 'Triatlón',
} as const
export type Sport = keyof typeof sports
export function isSport(value: unknown): value is Sport {
  return typeof value === 'string' && Object.hasOwn(sports, value)
}
export type ProfileInterest = 'swimmer' | 'coach' | 'coordinator'
export type CoachContext = 'independent' | 'school' | 'both'
export interface OnboardingPreferences {
  version: 1
  interests: ProfileInterest[]
  sports?: Sport[]
  coachContext: CoachContext | null
  completedAt: number
}
export interface OnboardingSnapshot {
  onboarding: OnboardingPreferences | null
}
export interface OnboardingInput {
  interests: ProfileInterest[]
  sports?: Sport[]
  coachContext: CoachContext | null
}
export function needsOnboarding(
  user:
    | {
        roles?: { admin?: boolean }
        onboarding?: { version?: number; completedAt?: number }
        /** Profile read timed out or failed; onboarding state is unknown. */
        profileUnknown?: boolean
      }
    | null
    | undefined
) {
  return Boolean(
    user &&
      !user.profileUnknown &&
      !user.roles?.admin &&
      !(user.onboarding?.version === 1 && user.onboarding.completedAt)
  )
}
export function validateOnboarding(value: unknown): OnboardingInput | null {
  if (!value || typeof value !== 'object') return null
  const input = value as Record<string, unknown>
  if (
    !Array.isArray(input.interests) ||
    !input.interests.length ||
    input.interests.length > 3 ||
    input.interests.some((item) => !['swimmer', 'coach', 'coordinator'].includes(item))
  )
    return null
  const selected = input.sports
  if (
    selected !== undefined &&
    (!Array.isArray(selected) ||
      selected.length > Object.keys(sports).length ||
      !selected.every(isSport))
  )
    return null
  const interests = [...new Set(input.interests)] as ProfileInterest[]
  if (
    interests.includes('coach') &&
    !['independent', 'school', 'both'].includes(String(input.coachContext))
  )
    return null
  return {
    interests,
    ...(selected === undefined ? {} : { sports: [...new Set(selected)] }),
    coachContext: interests.includes('coach') ? (input.coachContext as CoachContext) : null,
  }
}
