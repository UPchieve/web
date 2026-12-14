<template>
  <div class="student-dashboard" data-testid="student-dashboard">
    <div v-if="showAssignments">
      <StudentAssignments :assignments="user.studentAssignments" />
    </div>
    <div v-else-if="showGradeLevelSelect">
      <GradeLevelTask
        data-testid="grade-level-select"
        @dismissed="setGradeLevelTaskDismissed"
      />
    </div>
    <dashboard-banner
      v-else-if="!isVolunteerRelevantExperienceFakeDoorEnabled"
      :subheader="
        showDashboardRedesign ? `What can we help you with today?` : ``
      "
    />
    <!-- TODO: Make notices into a reusable component. -->
    <div class="dashboard-notices">
      <div
        v-if="downtimeBannerMessage"
        class="dashboard-notice dashboard-notice--warn"
      >
        <a href="https://upchieve.statuspage.io" target="_blank">{{
          downtimeBannerMessage
        }}</a>
      </div>

      <large-button
        v-if="impactStudySurveyCache"
        class="dashboard-notice"
        :class="'dashboard-notice--info'"
        :routeTo="`/surveys/impact-study/${impactStudySurveyCache.surveyId}`"
        :showArrow="false"
        >{{
          impactStudySurveyCache.rewardAmount
            ? `You almost earned $${impactStudySurveyCache.rewardAmount}!`
            : ''
        }}
        Finish up your survey <arrow-icon
      /></large-button>
    </div>

    <joined-class-modal
      v-if="joinedClassCode"
      @close-modal="() => (joinedClassCode = '')"
      :classCode="joinedClassCode"
    />
    <impact-study-survey-modal
      v-if="showImpactStudySurveyModal"
      :closeModal="toggleImpactStudySurveyModal"
      :impactStudyCampaignId="impactStudySurveyCampaignId"
    />

    <update-school-modal />

    <secondary-email-modal
      v-if="showSecondaryEmailModal"
      :showPermanentDismissOption="true"
      @dismissed="onSecondaryEmailDismissed"
      @completed="updateSecondaryEmail"
      @permanentlyDismissed="setPermanentlyDismissedSecondaryEmailModal"
    />

    <volunteer-relevant-experience-widget
      v-if="isVolunteerRelevantExperienceFakeDoorEnabled"
    />

    <subject-selection />

    <onboarding-modal
      v-if="isFirstDashboardVisit"
      :pages="onboardingFrames"
      :closeModal="() => firstDashboardVisit(false)"
      nextButtonText="Next"
      acceptButtonText="Get started!"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeMount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useAppModalStore } from '@/stores/app/modal'
import DashboardBanner from '@/views/DashboardView/DashboardBanner.vue'
import SubjectSelection from './SubjectSelection/index.vue'
import JoinedClassModal from './JoinedClassModal.vue'
import UpdateSchoolModal from './UpdateSchoolModal.vue'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import * as BrowserStorageService from '@/services/BrowserStorageService'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import ArrowIcon from '@/assets/arrow.svg'
import LargeButton from '@/components/LargeButton.vue'
import StudentAssignments from '@/components/StudentAssignments.vue'
import OnboardingModal from '@/components/OnboardingModal.vue'
import Student_Onboarding_Frame1 from '@/assets/student_onboarding_frames/Student_Onboarding_Frame1.avif?url'
import Student_Onboarding_Frame2 from '@/assets/student_onboarding_frames/Student_Onboarding_Frame2.avif?url'
import Student_Onboarding_Frame3 from '@/assets/student_onboarding_frames/Student_Onboarding_Frame3.avif?url'
import Student_Onboarding_Frame4 from '@/assets/student_onboarding_frames/Student_Onboarding_Frame4.avif?url'
import Student_Onboarding_Frame1Fallback from '@/assets/student_onboarding_frames/Student_Onboarding_Frame1.png?url'
import Student_Onboarding_Frame2Fallback from '@/assets/student_onboarding_frames/Student_Onboarding_Frame2.png?url'
import Student_Onboarding_Frame3Fallback from '@/assets/student_onboarding_frames/Student_Onboarding_Frame3.png?url'
import Student_Onboarding_Frame4Fallback from '@/assets/student_onboarding_frames/Student_Onboarding_Frame4.png?url'
import { getImpactStudyCacheKey } from '@/utils/cache-keys'
import SecondaryEmailModal from '@/views/SecondaryEmailModal.vue'
import { isEmpty } from 'lodash-es'
import getNotificationPermission from '@/utils/get-notification-permission'
import sendWebNotification from '@/utils/send-web-notification'
import {
  hasPermanentlyDismissedSecondaryEmailModal as checkPermanentlyDismissedSecondaryEmailModal,
  hasTemporarilyDismissedSecondaryEmailModal as checkTemporarilyDismissedSecondaryEmailModal,
  setTemporarilyDismissSecondaryEmailModal,
  setPermanentlyDismissSecondaryEmailModal,
  isTargetEmailDomain,
} from '@/utils/secondary-email-modal-utils'
import { plural } from '@/utils/plural'
import GradeLevelTask from '@/views/GradeLevelTask.vue'
import VolunteerRelevantExperienceWidget from './VolunteerRelevantExperienceWidget.vue'

const ImpactStudySurveyModal = defineAsyncComponent(
  () => import('./ImpactStudySurveyModal.vue')
)

type CachedImpactStudySurvey = {
  surveyId: number | string
  rewardAmount?: number
}

const productFlagsStore = useProductFlagsStore()
const { setImpactStudyCampaigns } = productFlagsStore
const { flags: productFlags } = storeToRefs(productFlagsStore)
const { show: showAppModal } = useAppModalStore()
const userStore = useUserStore()
const { addToUser } = userStore
const { user, showDashboardRedesign } = storeToRefs(userStore)
const sessionStore = useSessionStore()
const { firstDashboardVisit, updateHadASession } = sessionStore
const {
  latestSession,
  hadASession,
  isFirstDashboardVisit,
  session: currentSession,
} = storeToRefs(sessionStore)
const { subjects } = storeToRefs(useSubjectsStore())
const {
  downtimeBannerMessage,
  isAutoStartCollegeSessionActive,
  autoStartCollegeSessionTopic,
  isImpactStudySurveyEnabled,
  getImpactStudySurveyPayload,
  isSecondaryEmailOnProfilePageEnabled,
  volunteerSubjectPresenceVariant,
  isVolunteerRelevantExperienceFakeDoorEnabled,
} = storeToRefs(useFeatureFlagsStore())

const joinedClassCode = ref('')
const showImpactStudySurveyModal = ref(false)
const dismissedSecondaryEmailModal = ref(false)
const impactStudySurveyCampaignId = ref('')
const hasGradeLevel = !!user.value.gradeLevel
const dismissedGradeLevelTask = ref(false)

const showGradeLevelSelect = computed(
  () => !hasGradeLevel && !dismissedGradeLevelTask.value
)
const showAssignments = computed(() => user.value.studentAssignments?.length)
const hasPermanentlyDismissedSecondaryEmailModal = computed(() =>
  checkPermanentlyDismissedSecondaryEmailModal(user.value.id)
)
const hasTemporarilyDismissedSecondaryEmailModal = computed(() =>
  checkTemporarilyDismissedSecondaryEmailModal(user.value.id)
)
const isTargetEmailDomainForSecondaryEmailModal = computed(() =>
  isTargetEmailDomain(user.value.email)
)
const showSecondaryEmailModal = computed(
  () =>
    isSecondaryEmailOnProfilePageEnabled.value &&
    !dismissedSecondaryEmailModal.value &&
    user.value.pastSessions.length > 0 &&
    !user.value.proxyEmail &&
    !hasPermanentlyDismissedSecondaryEmailModal.value &&
    !hasTemporarilyDismissedSecondaryEmailModal.value &&
    isTargetEmailDomainForSecondaryEmailModal.value
)
const impactStudySurveyCache = computed<CachedImpactStudySurvey | undefined>(
  () => {
    const cacheHit = localStorage.getItem(getImpactStudyCacheKey(user.value.id))
    if (cacheHit && isImpactStudySurveyEnabled.value)
      return JSON.parse(cacheHit)
    return undefined
  }
)

function setGradeLevelTaskDismissed() {
  dismissedGradeLevelTask.value = true
  BrowserStorageService.setGradeLevelTaskInStorage()
}

function setPermanentlyDismissedSecondaryEmailModal() {
  setPermanentlyDismissSecondaryEmailModal(user.value.id, new Date())
}

function onSecondaryEmailDismissed() {
  dismissedSecondaryEmailModal.value = true
  setTemporarilyDismissSecondaryEmailModal(user.value.id)
}

function updateSecondaryEmail(email: string) {
  addToUser({
    proxyEmail: email,
  })
}

function toggleImpactStudySurveyModal() {
  showImpactStudySurveyModal.value = !showImpactStudySurveyModal.value
}

async function maybeTriggerVolunteerPresenceNotification() {
  const now = Date.now()
  const presenceKey = 'lastVolunteerPresenceNotificationAt'
  const lastNotifiedAt = localStorage.getItem(presenceKey)
  const sixHoursInMs = 1000 * 60 * 60 * 6
  const fiveMinutesInMs = 1000 * 60 * 5
  const hasRecentNotification =
    lastNotifiedAt && now - new Date(lastNotifiedAt).getTime() < sixHoursInMs

  const hasNoCurrentOrRecentSession =
    isEmpty(currentSession.value) &&
    latestSession.value?.createdAt &&
    new Date(latestSession.value.createdAt).getTime() < now - fiveMinutesInMs

  const hasRequestedSubjects = user.value?.latestRequestedSubjects.length > 0
  const hasPermissionGranted = getNotificationPermission() === 'granted'

  if (
    hasNoCurrentOrRecentSession &&
    hasRequestedSubjects &&
    hasPermissionGranted &&
    !hasRecentNotification
  ) {
    try {
      const { presenceBySubject } = await NetworkService.getVolunteerPresence()
      const mostRecentSubject = user.value.latestRequestedSubjects[0]
      const subject = subjects.value[mostRecentSubject]
      const totalOnlineForSubject = presenceBySubject[mostRecentSubject]
      if (!subject)
        throw new Error(
          `No subject ${mostRecentSubject} found in subjects store`
        )
      if (!totalOnlineForSubject) return

      const body =
        volunteerSubjectPresenceVariant.value === 'tutor-count-shown'
          ? `There ${plural(totalOnlineForSubject, 'is', 'are')} ${totalOnlineForSubject} ${plural(totalOnlineForSubject, 'tutor')} online for ${subject.displayName} right now!`
          : `There are tutors online ready to help in ${subject.displayName}!`

      sendWebNotification(
        `Get help in ${subject.displayName}!`,
        {
          body,
        },
        {
          totalVolunteersAvailable: totalOnlineForSubject,
          pageVisibility: document.visibilityState,
          subject: subject.name,
          experiment: POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE,
          type: POSTHOG_FEATURE_FLAGS.VOLUNTEER_SUBJECT_PRESENCE,
          variant: volunteerSubjectPresenceVariant.value,
        }
      )
      localStorage.setItem(presenceKey, new Date().toISOString())
    } catch (error) {
      LoggerService.noticeError(error)
    }
  }
}

function scheduleVolunteerPresenceNotification() {
  // Trigger notification after student has spent some time on the dashboard
  const twoMinutesInMS = 1000 * 60 * 2
  setTimeout(() => {
    maybeTriggerVolunteerPresenceNotification()
  }, twoMinutesInMS)
}

async function processImpactStudySurvey() {
  try {
    const payload = getImpactStudySurveyPayload.value
    if (!payload || !Object.keys(payload).length) return

    const { campaignId, surveyId, maxViewCount, rewardAmount, launchedAt } =
      payload
    if (!campaignId) return
    const campaigns = productFlags.value.impactStudyCampaigns
    if (!campaigns) {
      throw new Error('Impact study campaigns are not loaded')
    }
    let campaign = campaigns[campaignId]
    if (!campaign) {
      localStorage.removeItem(getImpactStudyCacheKey(user.value.id))
      campaign = {
        id: campaignId,
        // The flag payload is unvalidated and its surveyId and maxViewCount can be
        // a string or absent; the upsert body keeps them as received.
        surveyId: surveyId as unknown as number,
        viewCount: 0,
        maxViewCount: maxViewCount as number,
        rewardAmount,
        createdAt: new Date().toISOString(),
        launchedAt,
      }

      await NetworkService.upsertImpactStudyCampaign(campaign)
      campaigns[campaignId] = campaign
      setImpactStudyCampaigns(campaigns)
    }

    if (
      campaign.submittedAt ||
      campaign.viewCount >= (maxViewCount ?? Infinity)
    )
      return
    impactStudySurveyCampaignId.value = campaignId
    showImpactStudySurveyModal.value = true
  } catch (error) {
    LoggerService.noticeError(error)
  }
}

watch(isFirstDashboardVisit, (currentValue, previousValue) => {
  const hasJustDismissedWelcomeModal = !currentValue && previousValue
  const sessionTopic = autoStartCollegeSessionTopic.value

  if (
    hasJustDismissedWelcomeModal &&
    !hadASession.value &&
    user.value.pastSessions.length === 0 &&
    isAutoStartCollegeSessionActive.value &&
    typeof sessionTopic === 'string' &&
    sessionTopic.trim()
  ) {
    showAppModal({
      component: 'StartCollegeSessionModal',
      data: {
        showTemplateButtons: false,
        sessionTopic: sessionTopic.trim(),
      },
    })
  }
})

async function processImpactStudySurveyAfterSession() {
  await processImpactStudySurvey()
  // TODO: Replace `hadASession` with a more reliable session check (e.g. comparing session IDs),
  // since it's currently used more like `justHadASession` to trigger side effects when the user
  // finishes a session and returns to the dashboard
  // We have to reset here so that this isn't triggered on every dashboard view
  updateHadASession(false)
}

watch(hadASession, (currentValue, prevValue) => {
  if (currentValue && !prevValue) {
    processImpactStudySurveyAfterSession()
  }
})

watch(volunteerSubjectPresenceVariant, (currentValue, prevValue) => {
  if (currentValue && !prevValue) {
    scheduleVolunteerPresenceNotification()
  }
})

onBeforeMount(() => {
  if (BrowserStorageService.getGradeLevelTaskFromStorage()) {
    BrowserStorageService.setGradeLevelTaskInStorage()
    dismissedGradeLevelTask.value = true
  }
})

// TODO: Do this better.
// Dashboard page view ends up coming before account created/verified.
if (localStorage.getItem('isSSOSignUpRedirect')) {
  AnalyticsService.captureEvent(EVENTS.ACCOUNT_CREATED)
  AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED)
  AnalyticsService.captureGoogleAnalyticsEvent('student_sign_up')
  localStorage.removeItem('isSSOSignUpRedirect')
  firstDashboardVisit(true)
}

const classCode = localStorage.getItem('joinedClassCode')
if (classCode) {
  joinedClassCode.value = classCode
  localStorage.removeItem('joinedClassCode')
}

const onboardingFrames = [
  {
    step: 1,
    heading: 'Welcome to UPchieve!',
    text: "You're almost ready to get started! We just need to lay down some ground rules.",
    image: {
      url: Student_Onboarding_Frame1,
      type: 'image/avif',
      fallback: {
        url: Student_Onboarding_Frame1Fallback,
        type: 'image/png',
      },
    },
  },
  {
    step: 2,
    heading: 'Rule #1: Play Nice with Your Coach',
    text: "All UPchieve coaches are unpaid volunteers who want to help you succeed. Make sure to be friendly and respectful, and don't forget to say thank you and goodbye before ending your session!",
    image: {
      url: Student_Onboarding_Frame2,
      type: 'image/avif',
      fallback: {
        url: Student_Onboarding_Frame2Fallback,
        type: 'image/png',
      },
    },
  },
  {
    step: 3,
    heading: 'Rule #2: Engage in Learning',
    text: "You're on UPchieve to learn! Our coaches are only there to guide you, so be sure to actively participate in your session. Coaches are not allowed to give you the answers or do the work for you.",
    image: {
      url: Student_Onboarding_Frame3,
      type: 'image/avif',
      fallback: {
        url: Student_Onboarding_Frame3Fallback,
        type: 'image/png',
      },
    },
  },
  {
    step: 4,
    heading: 'Rule #3: Stay Safe Out There',
    text: "You came to UPchieve for homework help, not the tea. Keep conversations on-topic and don't share personal information like your phone number, IG handle, or email. Never connect with a coach offline.",
    image: {
      url: Student_Onboarding_Frame4,
      type: 'image/avif',
      fallback: {
        url: Student_Onboarding_Frame4Fallback,
        type: 'image/png',
      },
    },
  },
]

if (volunteerSubjectPresenceVariant.value) {
  scheduleVolunteerPresenceNotification()
}

if (hadASession.value) {
  processImpactStudySurveyAfterSession()
}
</script>

<style lang="scss" scoped>
.student-dashboard {
  @include flex-container(column);
  padding: 40px 20px;

  @include breakpoint-above('medium') {
    display: inline-flex;
    min-width: 100%;
    padding: 40px;
  }
}

.dashboard-notice {
  background-color: $c-success-green;
  border-radius: 8px;
  color: #fff;
  font-size: 16px;
  margin-top: 20px;
  font-weight: 500;
  padding: 15px;
  text-align: center;

  a {
    color: #fff;
    white-space: pre-line;

    &:hover {
      color: #f3f3f3;
      text-decoration: none;
    }
  }

  &:last-child {
    // TODO: a cleaner way to handle spacing issues with class SubjectSelection
    margin-bottom: -20px;
  }

  &--warn {
    background-color: $c-warning-orange;
  }

  &--info {
    background-color: $c-information-blue;
    color: #fff;
    width: 100%;

    svg {
      fill: #fff;
    }
  }

  &--summer-prep {
    color: #fff;
    background-color: $c-information-blue;
    a {
      text-decoration: underline;
      font-weight: bold;
    }
  }
}
.ai-bot {
  color: white;
  display: block;
  svg {
    fill: white;
    transform: scale(0.6);
  }
}
.volunteer-ad {
  padding-top: 40px;
}
</style>
