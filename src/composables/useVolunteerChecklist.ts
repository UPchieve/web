import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import type { ActionListItem } from '@/components/TaskCard.vue'
import PersonCardIcon from '@/assets/person-card.svg?component'
import PersonIcon from '@/assets/person.svg?component'
import CertificationIcon from '@/assets/certification.svg?component'
import TrainingIcon from '@/assets/training_icon.svg?component'
import config from '@/config'
import { useUserStore } from '@/stores/user'

type StepAction = Required<Pick<ActionListItem, 'subtitle' | 'status'>>
type PrioritizedAction = ActionListItem & { priority: number | undefined }

export const ETA = {
  BACKGROUND_INFO: 1,
  INTRO_TO_UPC: 20,
  UNLOCK_SUBJECT: 20,
  PROOF_OF_ID: 2,
}

const combinedCardSubheader =
  'Please complete our screening process before you can start working with students.'

function byPriority(a: PrioritizedAction, b: PrioritizedAction): number {
  return (a.priority ?? NaN) - (b.priority ?? NaN)
}

function addSortPriorityNum(status: StepAction['status']): number | undefined {
  if (status === 'complete') return 0
  if (status === 'error') return 1
  if (status === 'in-progress') return 2
  return undefined
}

export function useVolunteerChecklist() {
  const router = useRouter()
  const { user, hasASubjectCertification, hasCompletedVolunteerTraining } =
    storeToRefs(useUserStore())

  const showPhotoUploadModal = ref(false)

  const photoIdAction = computed<StepAction>(() => {
    switch (user.value.photoIdStatus) {
      case 'SUBMITTED':
        return {
          subtitle: 'Waiting for review (1-2 business days)',
          status: 'in-progress',
        }
      case 'APPROVED':
        return { subtitle: 'Completed', status: 'complete' }
      case 'REJECTED':
        return {
          subtitle: 'Please upload a different photo',
          status: 'error',
        }
      default:
        return { subtitle: 'Upload a photo ID', status: 'not-started' }
    }
  })

  const certificationAction = computed<StepAction>(() =>
    hasASubjectCertification.value
      ? { subtitle: 'Completed', status: 'complete' }
      : { subtitle: 'Pass at least one quiz', status: 'not-started' }
  )

  const trainingAction = computed<StepAction>(() => {
    if (hasCompletedVolunteerTraining.value) {
      return { subtitle: 'Completed', status: 'complete' }
    }

    const startedCourse = user.value.trainingCourses.upchieve101.progress > 0
    if (startedCourse) {
      return { subtitle: 'In progress', status: 'in-progress' }
    }

    return { subtitle: 'Go through our training', status: 'not-started' }
  })

  const hasCompletedBackgroundInfo = computed(
    () =>
      Object.hasOwn(user.value, 'occupation') &&
      user.value.occupation.length > 0 &&
      Object.hasOwn(user.value, 'country') &&
      user.value.country.length > 0
  )

  const approvalCardSubheader = computed(() => {
    if (user.value.volunteerPartnerOrg)
      return 'Just one step left to get approved to volunteer with UPchieve!'

    return 'Student safety is our top priority! Please complete our screening process before you can start working with students.'
  })

  const backgroundInfoSubtitle = computed(() =>
    hasCompletedBackgroundInfo.value ? 'Completed' : 'Fill out form'
  )

  const combinedActions = computed<PrioritizedAction[]>(() => [
    {
      title: 'Background information',
      subtitle: backgroundInfoSubtitle.value,
      status: hasCompletedBackgroundInfo.value ? 'complete' : 'not-started',
      onClick: goToBackgroundInfo,
      icon: PersonIcon,
      priority: 0,
      estimatedTimeToCompleteInMinutes: ETA.BACKGROUND_INFO,
    },
    {
      title: 'Complete Intro to UPchieve',
      subtitle: trainingAction.value.subtitle,
      status: trainingAction.value.status,
      onClick: clickUpchieve101Action,
      icon: TrainingIcon,
      priority: 1,
      estimatedTimeToCompleteInMinutes: ETA.INTRO_TO_UPC,
    },
    {
      title: 'Unlock a subject',
      subtitle: certificationAction.value.subtitle,
      status: certificationAction.value.status,
      onClick: clickCertificationAction,
      icon: CertificationIcon,
      priority: 2,
      estimatedTimeToCompleteInMinutes: ETA.UNLOCK_SUBJECT,
    },
    {
      title: 'Proof of identity',
      subtitle: photoIdAction.value.subtitle,
      status: photoIdAction.value.status,
      onClick: togglePhotoUploadModal,
      icon: PersonCardIcon,
      priority: 3,
      estimatedTimeToCompleteInMinutes: ETA.PROOF_OF_ID,
    },
  ])

  const openVolunteerApprovalAccountActions = computed(() => {
    const accountActions: PrioritizedAction[] = [
      {
        title: 'Background information',
        subtitle: backgroundInfoSubtitle.value,
        status: hasCompletedBackgroundInfo.value ? 'complete' : 'not-started',
        onClick: goToBackgroundInfo,
        icon: PersonIcon,
        priority: hasCompletedBackgroundInfo.value ? 0 : 1,
      },
      {
        title: 'Proof of identity',
        subtitle: photoIdAction.value.subtitle,
        status: photoIdAction.value.status,
        onClick: togglePhotoUploadModal,
        icon: PersonCardIcon,
        priority: addSortPriorityNum(photoIdAction.value.status),
      },
    ]

    return accountActions.sort(byPriority)
  })

  const partnerVolunteerApprovalAccountActions = computed(() => {
    const accountActions: PrioritizedAction[] = [
      {
        title: 'Background information',
        subtitle: backgroundInfoSubtitle.value,
        status: hasCompletedBackgroundInfo.value ? 'complete' : 'not-started',
        onClick: goToBackgroundInfo,
        icon: PersonIcon,
        priority: hasCompletedBackgroundInfo.value ? 0 : 1,
      },
      {
        title: 'Proof of identity',
        subtitle: 'Completed',
        status: 'complete',
        onClick: () => {},
        icon: PersonCardIcon,
        priority: 0,
      },
    ]

    return accountActions.sort(byPriority)
  })

  const safetyScreeningActions = computed(() =>
    !user.value.volunteerPartnerOrg ||
    config.partnerKeysThatRequirePhotoId.includes(
      user.value.volunteerPartnerOrg
    )
      ? openVolunteerApprovalAccountActions.value
      : partnerVolunteerApprovalAccountActions.value
  )

  const onboardingAccountActions = computed(() => {
    const onboardingActions: PrioritizedAction[] = [
      {
        title: 'Complete Intro to UPchieve',
        subtitle: trainingAction.value.subtitle,
        status: trainingAction.value.status,
        onClick: clickUpchieve101Action,
        icon: TrainingIcon,
        priority: addSortPriorityNum(trainingAction.value.status),
      },
      {
        title: 'Unlock a subject',
        subtitle: certificationAction.value.subtitle,
        status: certificationAction.value.status,
        onClick: clickCertificationAction,
        icon: CertificationIcon,
        priority: addSortPriorityNum(certificationAction.value.status),
      },
    ]
    return onboardingActions.sort(byPriority)
  })

  function togglePhotoUploadModal() {
    showPhotoUploadModal.value = !showPhotoUploadModal.value
  }

  function clickCertificationAction() {
    router.push('/training')
  }

  function clickUpchieve101Action() {
    router.push('/training/course/upchieve101')
  }

  function goToBackgroundInfo() {
    router.push('/background-information')
  }

  return {
    showPhotoUploadModal,
    photoIdAction,
    certificationAction,
    trainingAction,
    hasCompletedBackgroundInfo,
    approvalCardSubheader,
    combinedCardSubheader,
    combinedActions,
    safetyScreeningActions,
    onboardingAccountActions,
    togglePhotoUploadModal,
    clickCertificationAction,
    clickUpchieve101Action,
    goToBackgroundInfo,
  }
}
