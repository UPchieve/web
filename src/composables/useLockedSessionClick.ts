import { ref } from 'vue'
import type { Ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'
import { quizRoute } from '@/utils/quiz-route'
import { plural } from '@/utils/plural'
import { ETA } from '@/composables/useVolunteerChecklist'
import type { NextTask } from '@/views/DashboardView/VolunteerDashboard/NextTaskModal.vue'

export type LockedSession = {
  subTopic: string
  subjectDisplayName: string
}

type ChecklistSteps = {
  hasCompletedBackgroundInfo: Readonly<Ref<boolean>>
  goToBackgroundInfo: () => void
  clickUpchieve101Action: () => void
  togglePhotoUploadModal: () => void
}

export function useLockedSessionClick({
  hasCompletedBackgroundInfo,
  goToBackgroundInfo,
  clickUpchieve101Action,
  togglePhotoUploadModal,
}: ChecklistSteps) {
  const router = useRouter()
  const { user, hasCompletedVolunteerTraining } = storeToRefs(useUserStore())
  const subjectsStore = useSubjectsStore()

  const showNextTaskModal = ref(false)
  const nextTask = ref<NextTask | null>(null)

  function toggleNextTaskModal(task?: NextTask) {
    nextTask.value = task ? task : null
    showNextTaskModal.value = !showNextTaskModal.value
  }

  function goToSubjectCert(session: LockedSession) {
    if (subjectsStore.isComputedUnlockSubject(session.subTopic)) {
      // These subjects require you to take multiple quizzes to unlock them.
      // Send the user to the Training page
      router.push(`/training?openTo=${session.subTopic}`)
    } else {
      const quizSubject = subjectsStore.quizSubjectToUnlock(session.subTopic)
      router.push(quizRoute(quizSubject))
    }
  }

  function sessionClickDialog(session: LockedSession) {
    if (!hasCompletedBackgroundInfo.value) {
      AnalyticsService.captureEvent(
        EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
        {
          subject: session.subTopic,
          step: 'complete-background-info',
        }
      )
      return toggleNextTaskModal({
        title: 'Background Information',
        action: () => goToBackgroundInfo(),
        actionText: 'Fill out form',
        actionTime: `Filling out your <b>Background Information</b> takes about <b>${ETA.BACKGROUND_INFO}
          ${plural(ETA.BACKGROUND_INFO, 'minute')}</b>.`,
      })
    }

    if (!hasCompletedVolunteerTraining.value) {
      AnalyticsService.captureEvent(
        EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
        {
          subject: session.subTopic,
          step: 'complete-volunteer-training',
        }
      )
      return toggleNextTaskModal({
        title: 'Complete Intro to UPchieve',
        action: () => clickUpchieve101Action(),
        actionText: 'Go through our training',
        actionTime: `Completeing <b>Intro to UPchieve</b> training takes about <b>${ETA.INTRO_TO_UPC} ${plural(ETA.INTRO_TO_UPC, 'minute')}</b>.`,
      })
    }

    if (!user.value.certifications[session.subTopic].passed) {
      AnalyticsService.captureEvent(
        EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
        {
          subject: session.subTopic,
          step: 'subject-certification',
        }
      )
      return toggleNextTaskModal({
        title: 'Unlock a Subject',
        action: () => goToSubjectCert(session),
        actionText: `Unlock ${session.subjectDisplayName}`,
        actionTime: `Unlocking <b>${session.subjectDisplayName}</b> takes about <b>${ETA.UNLOCK_SUBJECT} ${plural(ETA.UNLOCK_SUBJECT, 'minute')}</b>.`,
      })
    }

    if (!user.value.photoIdStatus || user.value.photoIdStatus === 'EMPTY') {
      AnalyticsService.captureEvent(
        EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
        {
          subject: session.subTopic,
          step: `upload-photo-${user.value.photoIdStatus}`,
        }
      )
      return togglePhotoUploadModal()
    }

    if (user.value.photoIdStatus !== 'APPROVED') {
      AnalyticsService.captureEvent(
        EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
        {
          subject: session.subTopic,
          step: `upload-photo-${user.value.photoIdStatus}`,
        }
      )
      return togglePhotoUploadModal()
    }
  }

  return {
    showNextTaskModal,
    nextTask,
    toggleNextTaskModal,
    sessionClickDialog,
  }
}
