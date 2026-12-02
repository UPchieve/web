import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import {
  hasSeenShowOnlineStatusModal,
  hasSharedMilestone as hasSharedMilestoneInStorage,
  setHasSharedMilestone as setHasSharedMilestoneInStorage,
  setHasSeenShowOnlineStatusModal,
} from '@/services/BrowserStorageService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useUserStore } from '@/stores/user'
import { volunteerDataFromUser } from '@/utils/build-share-info-message'
import { shouldShowShareInfoModal } from '@/utils/share-info-modal-utils'

export function useVolunteerDashboardPrompts() {
  const { user, hasSharedMilestone } = storeToRefs(useUserStore())
  const { setHasSharedMilestone } = useUserStore()
  const { flags: productFlags, isLoaded: productFlagsLoaded } = storeToRefs(
    useProductFlagsStore()
  )
  const {
    getVolunteerMilestoneSharingStudyVariant,
    isShowInfoOptInEnabled,
    isVolunteerShowOnlineStatusFakeDoorEnabled,
  } = storeToRefs(useFeatureFlagsStore())

  const hasSeenMilestoneModal = ref(hasSharedMilestoneInStorage())
  const hasSeenOnlineStatusModal = ref(
    hasSeenShowOnlineStatusModal(user.value.id)
  )
  const closedShareInfoModal = ref(false)

  const hasSeenShareInfoModal = computed(
    () => user.value.publicProfileKeys != null
  )

  const typeOfMilestone = computed(() => {
    if (
      getVolunteerMilestoneSharingStudyVariant.value ===
      'completed-first-hour-of-tutoring'
    )
      return 'hour'
    else if (
      getVolunteerMilestoneSharingStudyVariant.value ===
      'tutored-first-three-students'
    )
      return 'students'
    return ''
  })
  const hasCompletedFirstHourOfTutoring = computed(
    () =>
      getVolunteerMilestoneSharingStudyVariant.value ===
        'completed-first-hour-of-tutoring' && user.value.hoursTutored >= 1
  )
  const hasTutoredFirstThreeStudents = computed(
    () =>
      getVolunteerMilestoneSharingStudyVariant.value ===
        'tutored-first-three-students' &&
      user.value.uniqueStudentsHelpedCount >= 3
  )
  const showMilestoneModal = computed(
    () =>
      !hasSeenMilestoneModal.value &&
      !hasSharedMilestone.value &&
      ((hasTutoredFirstThreeStudents.value &&
        typeOfMilestone.value === 'students') ||
        (typeOfMilestone.value === 'hour' &&
          hasCompletedFirstHourOfTutoring.value))
  )
  const showShareInfoModal = computed(() =>
    shouldShowShareInfoModal({
      isFeatureEnabled: isShowInfoOptInEnabled.value,
      hasChosen: hasSeenShareInfoModal.value,
      wasClosedThisVisit: closedShareInfoModal.value,
      productFlagsLoaded: productFlagsLoaded.value,
      dismissedAt: productFlags.value.shareInfoModalDismissedAt,
      numSessionsTutored: user.value.numSessionsTutored,
    })
  )
  const showOnlineStatusModal = computed(
    () =>
      !hasSeenOnlineStatusModal.value &&
      isVolunteerShowOnlineStatusFakeDoorEnabled.value
  )
  const volunteerInfo = computed(() => volunteerDataFromUser(user.value))

  watch(
    showShareInfoModal,
    (isVisible) => {
      if (isVisible) {
        AnalyticsService.captureEvent(EVENTS.VOLUNTEER_SAW_SHARE_INFO_MODAL)
      }
    },
    { immediate: true }
  )

  function handleMilestoneModalClose() {
    setHasSharedMilestoneInStorage()
    setHasSharedMilestone(true)
    hasSeenMilestoneModal.value = true
  }

  function toggleShareInfoModal() {
    closedShareInfoModal.value = true
  }

  function closeOnlineStatusModal() {
    setHasSeenShowOnlineStatusModal(user.value.id)
    hasSeenOnlineStatusModal.value = true
  }

  return {
    typeOfMilestone,
    showMilestoneModal,
    showShareInfoModal,
    showOnlineStatusModal,
    volunteerInfo,
    handleMilestoneModalClose,
    toggleShareInfoModal,
    closeOnlineStatusModal,
  }
}
