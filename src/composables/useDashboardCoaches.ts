import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useCoachStatuses } from '@/composables/useCoachStatuses'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS } from '@/consts'
import type { PastVolunteer } from '@/types/students'
import type { Subject } from '@/types/subjects'

export type DashboardCoach = {
  volunteerId: string
  firstName: string
  lastSubject: string
  subjects: Subject[]
}

const MAX_COACHES = 2
const READY_TIMEOUT_MS = 2000

export function useIsDashboardCoachesEligible() {
  const flags = useFeatureFlagsStore()
  const userStore = useUserStore()
  return computed(
    () =>
      userStore.isStudent &&
      flags.isStudentDashboardRerequestCoachEnabled &&
      flags.isStudentRequestSpecificVolunteerSessionsEnabled &&
      flags.isShowCoachStatusEnabled
  )
}

export function useDashboardCoaches() {
  if (!useIsDashboardCoachesEligible().value) {
    return {
      coaches: computed<DashboardCoach[]>(() => []),
      isReady: computed(() => true),
    }
  }

  const subjectsStore = useSubjectsStore()
  const { statuses, isLoading: isLoadingStatuses } = useCoachStatuses()
  const pastVolunteers = ref<PastVolunteer[] | null>(null)
  const isLoadingPastVolunteers = ref(true)
  const hasStatuses = ref(false)
  const hasTimedOut = ref(false)
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  watch(isLoadingStatuses, (isLoading, wasLoading) => {
    if (wasLoading && !isLoading) hasStatuses.value = true
  })

  const isReady = computed(
    () =>
      hasTimedOut.value || (!isLoadingPastVolunteers.value && hasStatuses.value)
  )

  function activeSubjects(volunteer: PastVolunteer) {
    return volunteer.subjects
      .map((name) => subjectsStore.subjects[name] as Subject | undefined)
      .filter((subject): subject is Subject => !!subject?.active)
  }

  const coaches = computed<DashboardCoach[]>(() =>
    (pastVolunteers.value ?? [])
      .filter(
        (volunteer) =>
          !volunteer.isUnavailable &&
          statuses.value[volunteer.volunteerId] === 'online'
      )
      .map((volunteer) => ({
        volunteerId: volunteer.volunteerId,
        firstName: volunteer.firstName,
        lastSubject: volunteer.lastSession.subjectDisplayName,
        subjects: activeSubjects(volunteer),
      }))
      .filter((coach) => coach.subjects.length)
      .slice(0, MAX_COACHES)
  )

  const stopWatchingForShown = watch(
    [pastVolunteers, hasStatuses],
    ([volunteers, statusesLoaded]) => {
      if (!volunteers || !statusesLoaded) return
      AnalyticsService.captureEvent(EVENTS.STUDENT_DASHBOARD_REREQUEST_SHOWN, {
        onlineCoachCount: coaches.value.length,
        volunteerIds: coaches.value.map((coach) => coach.volunteerId),
      })
      stopWatchingForShown()
    }
  )

  onMounted(async () => {
    timeoutId = setTimeout(() => {
      hasTimedOut.value = true
    }, READY_TIMEOUT_MS)
    try {
      const response = await NetworkService.getPastVolunteers()
      pastVolunteers.value = response.pastVolunteers
    } catch (err) {
      LoggerService.noticeError(err)
      stopWatchingForShown()
    } finally {
      isLoadingPastVolunteers.value = false
    }
  })

  onUnmounted(() => clearTimeout(timeoutId))

  return { coaches, isReady }
}
