export interface OrientationProgress {
  currentStep: number
  answers: Record<string, string>
  tutorCount: number
  safetyAnswers: string[]
  safetyChecked: boolean
  conductAgreed: boolean
  recruitName: string
  recruitReason: string
}

function storageKey(groupId: string, userId: string) {
  return `nths-orientation:v1:${groupId}:${userId}`
}

export function loadOrientationProgress(
  groupId: string,
  userId: string
): OrientationProgress | undefined {
  try {
    const raw = localStorage.getItem(storageKey(groupId, userId))
    if (!raw) return
    const data: unknown = JSON.parse(raw)
    if (!data || typeof data !== 'object') return
    const value = data as Record<string, unknown>
    const keys = [
      'president-meeting',
      'office-hours',
      'active-tutors',
      'school-approval',
      'meetings',
    ]
    const safetyOptions = ['school', 'friends', 'nearby', 'online', 'friend']
    if (
      !Number.isInteger(value.currentStep) ||
      (value.currentStep as number) < 1 ||
      (value.currentStep as number) > 6 ||
      !value.answers ||
      typeof value.answers !== 'object' ||
      Array.isArray(value.answers) ||
      !Object.entries(value.answers).every(
        ([key, answer]) =>
          keys.includes(key) && (answer === 'Required' || answer === 'Optional')
      ) ||
      !Number.isInteger(value.tutorCount) ||
      (value.tutorCount as number) < 3 ||
      (value.tutorCount as number) > 12 ||
      !Array.isArray(value.safetyAnswers) ||
      !value.safetyAnswers.every(
        (answer) => typeof answer === 'string' && safetyOptions.includes(answer)
      ) ||
      typeof value.safetyChecked !== 'boolean' ||
      typeof value.conductAgreed !== 'boolean' ||
      typeof value.recruitName !== 'string' ||
      typeof value.recruitReason !== 'string'
    )
      return
    return value as unknown as OrientationProgress
  } catch {
    return
  }
}

export function saveOrientationProgress(
  groupId: string,
  userId: string,
  progress: OrientationProgress
) {
  try {
    localStorage.setItem(storageKey(groupId, userId), JSON.stringify(progress))
  } catch {
    // Orientation remains usable when storage is unavailable or full.
  }
}

export function clearOrientationProgress(groupId: string, userId: string) {
  try {
    localStorage.removeItem(storageKey(groupId, userId))
  } catch {
    // Completion is recorded by the server even when storage is unavailable.
  }
}
