import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAutoJoinVolunteerStore } from '@/stores/auto-join-volunteer'
import { useVolunteerStore } from '@/stores/volunteer'
import router from '@/router'
import SessionService, { type Session } from '@/services/SessionService'
import Case from 'case'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

const THREE_MINUTES = 1000 * 60 * 3
export const MINIMUM_TIME_BETWEEN_SESSIONS = THREE_MINUTES
export const DEFAULT_AUTO_JOIN_DELAY = THREE_MINUTES
const MINIMUM_RECHECK_DELAY = 1000

export const AMERICA_COUNTS_SUBTOPICS = [
  '6thGradeMath',
  '7thGradeMath',
  '8thGradeMath',
  'prealgebra',
  'algebraOne',
]

export const AMERICA_COUNTS_GRADE_LEVELS = ['6th', '7th', '8th', '9th']

type EligibilityVolunteer = {
  subjects: string[]
  mutedSubjectAlerts?: string[]
}

type EligibilitySession = {
  student: { currentGradeName: string }
  subTopic: string
}

type AutoJoinGroup = {
  isEligibleSession: (args: {
    volunteer: EligibilityVolunteer
    session: EligibilitySession
  }) => boolean
}

/*
  Groups of volunteers that are auto-joined into sessions, keyed by the
  sponsorship key. `isEligibleSession` decides which sessions the group sees
  on the dashboard. Auto-join additionally requires the volunteer to be
  certified in the subject (see `autoJoinableSessions` in the volunteer store).

  Key order is priority order: if a volunteer belongs to more than one group,
  the first group listed here wins.
*/
export const AUTO_JOIN_GROUPS = {
  'america-counts': {
    isEligibleSession: ({ volunteer, session }) =>
      volunteer.subjects.includes(session.subTopic) &&
      AMERICA_COUNTS_SUBTOPICS.includes(session.subTopic) &&
      AMERICA_COUNTS_GRADE_LEVELS.includes(session.student.currentGradeName),
  },
  // Federal work study: any subject, unless muted. Like any other volunteer,
  // they still see "locked" (uncertified) sessions on the dashboard.
  fws: {
    isEligibleSession: ({ volunteer, session }) =>
      !(volunteer.mutedSubjectAlerts ?? []).includes(session.subTopic),
  },
} satisfies Record<string, AutoJoinGroup>

export type AutoJoinGroupKey = keyof typeof AUTO_JOIN_GROUPS

const AUTO_JOIN_GROUP_KEYS = Object.keys(AUTO_JOIN_GROUPS) as AutoJoinGroupKey[]

export function getAutoJoinGroupKey(user?: {
  sponsorships?: { key: string }[]
}): AutoJoinGroupKey | null {
  const sponsorshipKeys = user?.sponsorships?.map(({ key }) => key) ?? []
  return (
    AUTO_JOIN_GROUP_KEYS.find((key) => sponsorshipKeys.includes(key)) ?? null
  )
}

export function isEligibleSession({
  volunteer,
  session,
  groupKey,
}: {
  volunteer: EligibilityVolunteer
  session: EligibilitySession
  groupKey: AutoJoinGroupKey | null
}) {
  if (!groupKey) return false
  return AUTO_JOIN_GROUPS[groupKey].isEligibleSession({ volunteer, session })
}

function getOldestSession(sessions: Session[]) {
  return [...sessions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  )[0]
}

export function joinOldestSession(sessions: Session[]) {
  joinSession(getOldestSession(sessions))
}

function joinSession(session: Session) {
  /* Copied from src/views/DashboardView/VolunteerDashboard/ListSessions.vue:79 */
  const { type, subTopic, id } = session
  const path = `/session/${Case.kebab(type)}/${Case.kebab(subTopic)}/${id}`

  if (type && subTopic && id) {
    router.push(path)
  }
}

function getSessionAgeInMs(session: Session, now = Date.now()) {
  const createdAt = new Date(session.createdAt).getTime()
  if (!Number.isFinite(createdAt)) return null
  return now - createdAt
}

function getSessionsWithWaitTime(sessions: Session[], now = Date.now()) {
  const sessionsWithWaitTime: { session: Session; age: number }[] = []
  for (const session of sessions ?? []) {
    const age = getSessionAgeInMs(session, now)
    if (age !== null) sessionsWithWaitTime.push({ session, age })
  }
  return sessionsWithWaitTime
}

let recheckTimeoutId: ReturnType<typeof setTimeout> | null = null

function clearRecheck() {
  if (recheckTimeoutId) {
    clearTimeout(recheckTimeoutId)
    recheckTimeoutId = null
  }
}

function scheduleRecheck(delayInMs: number) {
  clearRecheck()
  const delay = Number.isFinite(delayInMs)
    ? Math.max(delayInMs, MINIMUM_RECHECK_DELAY)
    : MINIMUM_RECHECK_DELAY
  recheckTimeoutId = setTimeout(() => {
    recheckTimeoutId = null
    useAutoJoinVolunteerStore().maybeJoin()
  }, delay)
}

function getAutoJoinDelayInMs() {
  const payload = useFeatureFlagsStore().americaCountsAutoJoinDelayPayload

  if (payload === null || payload === undefined || payload === '') {
    return DEFAULT_AUTO_JOIN_DELAY
  }

  const delayInMs = Number(payload)
  return Number.isFinite(delayInMs) && delayInMs >= 0
    ? delayInMs
    : DEFAULT_AUTO_JOIN_DELAY
}

function getCooldownId() {
  return useAutoJoinVolunteerStore().cooldownId
}

/*
  Auto-join sessions are sessions that are automatically
  joined by the volunteer when they are accepted into the session.
  This applies to the groups in AUTO_JOIN_GROUPS (America Counts, FWS).

  We need to check if the volunteer is...
    1. an auto-join volunteer (see AUTO_JOIN_GROUPS)
    2. not currently in a session
    3. they are outside of their cooldown period
    4. student is NOT a test user or shadow banned
    5. the volunteer is certified in the session's subject AND the session
        passes the volunteer's group `isEligibleSession` check
        (America Counts: approved AMERICA_COUNTS_GRADE_LEVELS and
        AMERICA_COUNTS_SUBTOPICS; FWS: subject is not muted).
        NOTE: both are applied before this runs: `isEligibleSession` in the
        volunteer store's handleIncomingSessions, certification in its
        autoJoinableSessions
    6. the student has been waiting for at least the auto-join delay
        (the americaCountsAutoJoinDelayPayload flag, which falls back to
        DEFAULT_AUTO_JOIN_DELAY)

    If all of these conditions are met, we can automatically join the session.

  ADDITIONALLY, after cool down, we need to check if there are any sessions waiting for pickup.
  if there are, we should join the one that has been waiting the longest.
*/
export async function maybeAutoJoinOldestSession(sessions: Session[]) {
  clearRecheck()

  const sessionsWithWaitTime = getSessionsWithWaitTime(sessions)
  if (sessionsWithWaitTime.length === 0) return

  const minSessionWaitTime = getAutoJoinDelayInMs()

  const joinableSessions = sessionsWithWaitTime
    .filter(({ age }) => age >= minSessionWaitTime)
    .map(({ session }) => session)

  if (joinableSessions.length === 0) {
    // Nothing has waited long enough yet. Check again when the oldest
    // session crosses the wait threshold.
    const longestWaitTime = sessionsWithWaitTime.reduce(
      (longest, { age }) => Math.max(longest, age),
      0
    )
    scheduleRecheck(minSessionWaitTime - longestWaitTime)
    return
  }

  const currentSession = await SessionService.getCurrentSession()
  if (!currentSession) return
  const isInASession = currentSession.sessionData.id
  const isReady = await shouldAutoJoin()

  if (isInASession || !isReady) return

  AnalyticsService.captureEvent(EVENTS.AUTO_JOINED_SESSION)
  joinOldestSession(joinableSessions)
}

async function shouldAutoJoin() {
  const latestSession = await SessionService.getLatestSession()

  if (latestSession.sessionData?.id) {
    const latestSessionCreatedAt = new Date(latestSession.sessionData.createdAt)
    const now = new Date()
    const timeSinceLatestSession =
      now.getTime() - latestSessionCreatedAt.getTime()

    if (timeSinceLatestSession < MINIMUM_TIME_BETWEEN_SESSIONS) {
      useAutoJoinVolunteerStore().startCooldown(
        MINIMUM_TIME_BETWEEN_SESSIONS - timeSinceLatestSession
      )
      return false
    }
  }

  return (
    !isOnAutoJoinDisabledPage() &&
    useVolunteerStore().isReadyToTutor &&
    useAutoJoinVolunteerStore().isAutoJoinVolunteer &&
    getCooldownId() === null
  )
}

const NO_AUTO_JOIN_URL_FRAGMENTS = [
  'feedback',
  'sessions',
  'session',
  'training',
]
function isOnAutoJoinDisabledPage() {
  const path = router.currentRoute.value.path
  const pathParts = path.split('/')
  const doesIntersect = pathParts.some((part) =>
    NO_AUTO_JOIN_URL_FRAGMENTS.includes(part)
  )
  return doesIntersect
}
