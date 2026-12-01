<template>
  <div class="volunteer-dashboard">
    <VolunteerDashboardBanner />

    <!-- TODO: Make notices into a reusable component. -->
    <div v-if="downtimeBannerMessage" class="dashboard-notice">
      <a href="https://upchieve.statuspage.io" target="_blank">{{
        downtimeBannerMessage
      }}</a>
    </div>

    <div
      class="volunteer-dashboard__body"
      :class="{
        'volunteer-dashboard__body--essay-review':
          shouldShowEssayReviewCard || shouldShowNameChapterCard,
      }"
    >
      <template v-if="user.isApproved && user.isOnboarded">
        <ListSessionsCard
          :notificationsCardWasDismissed="notificationsCardWasDismissed"
        />
        <NameChapterCard v-if="shouldShowNameChapterCard" />
        <TaskCard
          v-if="shouldShowEssayReviewCard"
          title="Review Student Submissions"
          subtitle="Give students thoughtful, asynchronous feedback when it works for you."
          :actions="essayReviewActions"
        >
          <template v-slot:icon>
            <SquareTextIcon />
          </template>
        </TaskCard>
        <ImpactSummaryCard />
      </template>
      <template v-else-if="isCombinedOnboardingChecklistEnabled">
        <ListSessionsCard
          v-if="user.isApproved"
          :notificationsCardWasDismissed="notificationsCardWasDismissed"
          :sessionClickOverride="sessionClickDialog"
        />
        <NameChapterCard v-if="shouldShowNameChapterCard" />
        <TaskCard
          title="New Volunteer Checklist"
          :show-estimated-time="true"
          :subtitle="combinedCardSubheader"
          :actions="combinedActions"
        >
          <template v-slot:icon>
            <OnboardingIcon v-if="user.isApproved" />
            <VerificationIcon v-else />
          </template>
        </TaskCard>
      </template>
      <template v-else>
        <NameChapterCard v-if="shouldShowNameChapterCard" />
        <TaskCard
          v-if="!user.isApproved"
          data-testid="safety-screening"
          title="Safety Screening"
          :subtitle="approvalCardSubheader"
          :actions="safetyScreeningActions"
        >
          <template v-slot:icon>
            <VerificationIcon />
          </template>
        </TaskCard>
        <TaskCard
          title="New Volunteer Checklist"
          subtitle="While waiting for your safety screening to process, complete our quick onboarding so you're ready to start helping students as soon as possible"
          :actions="onboardingAccountActions"
        >
          <template v-slot:icon>
            <OnboardingIcon />
          </template>
        </TaskCard>
      </template>

      <TaskCard
        v-if="shouldShowNotificationsCard"
        id="dashboard-notifications-card"
        title="Get Notified About Student Requests"
        subtitle="Never miss an opportunity to help students by enabling browser notifications and opting-in to text messages."
        :actions="notificationActions"
        :dismissOptions="{ onDismiss: toggleDidDismissNotificationsCard }"
      >
        <template v-slot:icon>
          <RingingNotificationBellIcon />
        </template>
        <template v-slot:content>
          <div class="video-wrapper">
            <iframe
              class="video"
              src="https://player.vimeo.com/video/797113791?badge=0&amp;autopause=0&amp;player_id=0&amp;app_id=58479"
              title="Vimeo video player"
              allow="
                accelerometer;
                autoplay;
                clipboard-write;
                encrypted-media;
                gyroscope;
                picture-in-picture;
                web-share;
              "
              referrerpolicy="strict-origin-when-cross-origin"
              allowfullscreen
            ></iframe>
          </div>
        </template>
      </TaskCard>
    </div>

    <joined-team-modal
      v-if="joinedTeamCode && group?.groupInfo?.name"
      @close-modal="() => (joinedTeamCode = '')"
      :teamCode="joinedTeamCode"
      :teamName="group.groupInfo.name"
    />

    <photo-upload-modal
      v-if="showPhotoUploadModal"
      :closeModal="togglePhotoUploadModal"
    />

    <volunteer-welcome-modal
      v-if="showWelcomeModal"
      :closeModal="toggleWelcomeModal"
    />

    <share-milestone-modal
      v-if="showMilestoneModal"
      :closeModal="handleMilestoneModalClose"
      :typeOfMilestone="typeOfMilestone"
    />
    <next-task-modal
      v-if="showNextTaskModal"
      :closeModal="toggleNextTaskModal"
      :nextTask="nextTask"
    />
    <volunteer-share-info-modal
      v-if="showShareInfoModal"
      :closeModal="toggleShareInfoModal"
      :info="volunteerInfo"
    />

    <show-online-status-modal
      v-if="showOnlineStatusModal"
      :closeModal="closeOnlineStatusModal"
    />
  </div>
</template>

<script>
import { mapActions, mapState as mapPiniaState } from 'pinia'
import { useAppModalStore } from '@/stores/app/modal'
import { useNthsStore } from '@/stores/nths'
import { nthsDestination } from '@/views/NTHS/nths-route-helpers'
import NameChapterCard from './NameChapterCard.vue'
import { mapState, mapGetters } from 'vuex'
import PhotoUploadModal from './PhotoUploadModal.vue'
import NextTaskModal from './NextTaskModal.vue'
import VolunteerWelcomeModal from '@/views/DashboardView/VolunteerDashboard/VolunteerWelcomeModal.vue'
import SquareTextIcon from '@/assets/square-text-icon.svg'
import PersonCardIcon from '@/assets/person-card.svg'
import PersonIcon from '@/assets/person.svg'
import CertificationIcon from '@/assets/certification.svg'
import VerificationIcon from '@/assets/verification.svg'
import OnboardingIcon from '@/assets/onboarding.svg'
import TrainingIcon from '@/assets/training_icon.svg'
import RingingNotificationBellIcon from '@/assets/icons/ringing-notification-bell.svg'
import SimpleRingingBellIcon from '@/assets/icons/simple-ringing-notification-bell.svg'
import config from '@/config'
import { vTooltip } from 'maz-ui'
import ShareMilestoneModal from '@/views/DashboardView/VolunteerDashboard/ShareMilestoneModal.vue'
import setNotificationPermission from '@/utils/set-notification-permission'
import getNotificationPermission from '@/utils/get-notification-permission'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import TaskCard from '@/components/TaskCard.vue'
import ListSessionsCard from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessionsCard.vue'
import JoinedTeamModal from './JoinedTeamModal.vue'
import { quizRoute } from '@/utils/quiz-route'
import ImpactSummaryCard from '@/components/ImpactSummaryCard.vue'
import VolunteerShareInfoModal from '@/components/VolunteerShareInfoModal.vue'
import { volunteerDataFromUser } from '@/utils/build-share-info-message'
import ShowOnlineStatusModal from './ShowOnlineStatusModal.vue'
import {
  hasSeenShowOnlineStatusModal,
  setHasSeenShowOnlineStatusModal,
} from '@/services/BrowserStorageService'
import { useProductFlagsStore } from '@/stores/product-flags'
import { shouldShowShareInfoModal } from '@/utils/share-info-modal-utils'
import VolunteerDashboardBanner from '@/views/DashboardView/VolunteerDashboard/VolunteerDashboardBanner.vue'

const ETA = {
  BACKGROUND_INFO: 1,
  INTRO_TO_UPC: 20,
  UNLOCK_SUBJECT: 20,
  PROOF_OF_ID: 2,
}

export default {
  name: 'volunteer-dashboard',
  components: {
    VolunteerDashboardBanner,
    ListSessionsCard,
    TaskCard,
    NameChapterCard,
    PhotoUploadModal,

    SquareTextIcon,
    VerificationIcon,
    RingingNotificationBellIcon,
    // eslint-disable-next-line vue/no-unused-components
    SimpleRingingBellIcon,
    OnboardingIcon,
    VolunteerWelcomeModal,
    ShareMilestoneModal,
    JoinedTeamModal,
    NextTaskModal,
    ImpactSummaryCard,
    VolunteerShareInfoModal,
    ShowOnlineStatusModal,
  },
  directives: {
    tooltip: vTooltip,
  },

  async created() {
    if (this.isFirstDashboardVisit) {
      this.toggleWelcomeModal()
    }

    if ('Notification' in window) {
      this.notificationPermission = Notification.permission
    } else {
      this.notificationPermission = 'denied'
    }

    this.notificationsCardWasDismissed =
      localStorage.getItem('DISMISSED_NOTIFICATIONS_CARD') === this.user.id

    this.hasSeenOnlineStatusModal = hasSeenShowOnlineStatusModal(this.user.id)

    if (localStorage.getItem('isSSOSignUpRedirect')) {
      AnalyticsService.registerVolunteer(this.user)
      AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED, {
        verificationMethod: VERIFICATION_METHOD.EMAIL,
      })

      localStorage.removeItem('isSSOSignUpRedirect')
    }

    const joinedTeamCode = localStorage.getItem('joinedTeamCode')
    if (joinedTeamCode) {
      this.joinedTeamCode = joinedTeamCode
      localStorage.removeItem('joinedTeamCode')
    }
  },
  data() {
    return {
      showPhotoUploadModal: false,
      showWelcomeModal: false,
      showNextTaskModal: false,
      hasSeenMilestoneModal: localStorage.getItem('hasSharedMilestone'),
      notificationPermission: 'default',
      notificationsCardWasDismissed: false,
      joinedTeamCode: '',
      nextTask: {},
      hasSeenOnlineStatusModal: false,
      essayReviewCardImpressionTracked: false,
      pendingSubmissionCount: null,
      closedShareInfoModal: false,
    }
  },
  computed: {
    ...mapPiniaState(useProductFlagsStore, {
      productFlags: 'flags',
      productFlagsLoaded: 'isLoaded',
    }),
    ...mapState({
      user: (state) => state.user.user,
      isFirstDashboardVisit: (state) => state.user.isFirstDashboardVisit,
      hasSharedMilestone: (state) => state.user.hasSharedMilestone,
      availabilityLastModifiedAt: (state) =>
        state.user.user?.availabilityLastModifiedAt,
      hasSeenShareInfoModal() {
        return this.user.publicProfileKeys != null
      },
    }),
    ...mapPiniaState(useNthsStore, {
      group: (store) => store.NTHSGroups?.[0],
    }),
    ...mapGetters({
      isSessionAlive: 'user/isSessionAlive',
      sessionPath: 'user/sessionPath',
      hasSelectedAvailability: 'user/hasSelectedAvailability',
      downtimeBannerMessage: 'featureFlags/downtimeBannerMessage',
      getVolunteerMilestoneSharingStudyVariant:
        'featureFlags/getVolunteerMilestoneSharingStudyVariant',
      hasCompletedVolunteerTraining: 'user/hasCompletedVolunteerTraining',
      isComputedUnlockSubject: 'subjects/isComputedUnlockSubject',
      quizSubjectToUnlock: 'subjects/quizSubjectToUnlock',
      isCombinedOnboardingChecklistEnabled:
        'featureFlags/isCombinedOnboardingChecklistEnabled',
      hasASubjectCertification: 'user/hasASubjectCertification',
      isShowInfoOptInEnabled: 'featureFlags/isShowInfoOptInEnabled',
      isVolunteerAsyncEssayReviewEnabled:
        'featureFlags/isVolunteerAsyncEssayReviewEnabled',
      isVolunteerShowOnlineStatusFakeDoorEnabled:
        'featureFlags/isVolunteerShowOnlineStatusFakeDoorEnabled',
    }),
    shouldShowNotificationsCard() {
      return (
        !this.notificationsCardWasDismissed &&
        !this.hasCompletedAllNotificationActions
      )
    },
    shouldShowEssayReviewCard() {
      return (
        this.user.isApproved &&
        this.user.isOnboarded &&
        this.user.banType !== 'complete' &&
        this.user.banType !== 'shadow' &&
        this.isVolunteerAsyncEssayReviewEnabled &&
        this.user.subjects?.some((subject) =>
          ['applicationEssays', 'collegeList'].includes(subject)
        )
      )
    },
    shouldShowNameChapterCard() {
      return nthsDestination(this.$store) === 'create'
    },
    essayReviewActions() {
      const title =
        this.pendingSubmissionCount === null
          ? 'See submissions awaiting review'
          : `${this.pendingSubmissionCount} ${
              this.pendingSubmissionCount === 1 ? 'submission' : 'submissions'
            } awaiting review`

      return [
        {
          title,
          subtitle: 'Open review list',
          // Essay review is recurring, so this action never becomes complete
          status: 'not-started',
          onClick: this.openEssayReviews,
          icon: SquareTextIcon,
        },
      ]
    },

    photoIdAction() {
      switch (this.user.photoIdStatus) {
        case 'EMPTY':
          return {
            subtitle: 'Upload a photo ID',
            status: 'not-started',
          }
        case 'SUBMITTED':
          return {
            subtitle: 'Waiting for review (1-2 business days)',
            status: 'in-progress',
          }
        case 'APPROVED':
          return {
            subtitle: 'Completed',
            status: 'complete',
          }
        case 'REJECTED':
          return {
            subtitle: 'Please upload a different photo',
            status: 'error',
          }
        default:
          return {
            subtitle: 'Upload a photo ID',
            status: 'not-started',
          }
      }
    },

    availabilityAction() {
      if (this.hasSelectedAvailability)
        return {
          subtitle: 'Completed',
          status: 'complete',
        }

      return {
        subtitle: 'Select at least one hour',
        status: 'not-started',
      }
    },

    certificationAction() {
      return this.hasASubjectCertification
        ? {
            subtitle: 'Completed',
            status: 'complete',
          }
        : {
            subtitle: 'Pass at least one quiz',
            status: 'not-started',
          }
    },

    trainingAction() {
      const passedQuiz = this.hasCompletedVolunteerTraining
      if (passedQuiz)
        return {
          subtitle: 'Completed',
          status: 'complete',
        }

      const startedCourse = this.user.trainingCourses.upchieve101.progress > 0
      if (startedCourse)
        return {
          subtitle: 'In progress',
          status: 'in-progress',
        }

      return {
        subtitle: 'Go through our training',
        status: 'not-started',
      }
    },

    hasCompletedBackgroundInfo() {
      return (
        Object.hasOwn(this.user, 'occupation') &&
        this.user.occupation.length > 0 &&
        Object.hasOwn(this.user, 'country') &&
        this.user.country.length > 0
      )
    },

    approvalCardSubheader() {
      if (this.user.volunteerPartnerOrg)
        return 'Just one step left to get approved to volunteer with UPchieve!'

      return 'Student safety is our top priority! Please complete our screening process before you can start working with students.'
    },

    combinedCardSubheader() {
      return 'Please complete our screening process before you can start working with students.'
    },

    combinedActions() {
      return [
        {
          title: 'Background information',
          subtitle: this.hasCompletedBackgroundInfo
            ? 'Completed'
            : 'Fill out form',
          status: this.hasCompletedBackgroundInfo ? 'complete' : 'not-started',
          onClick: this.goToBackgroundInfo,
          icon: PersonIcon,
          priority: 0,
          estimatedTimeToCompleteInMinutes: ETA.BACKGROUND_INFO,
        },
        {
          title: 'Complete Intro to UPchieve',
          subtitle: this.trainingAction.subtitle,
          status: this.trainingAction.status,
          onClick: this.clickUpchieve101Action,
          icon: TrainingIcon,
          priority: 1,
          estimatedTimeToCompleteInMinutes: ETA.INTRO_TO_UPC,
        },
        {
          title: 'Unlock a subject',
          subtitle: this.certificationAction.subtitle,
          status: this.certificationAction.status,
          onClick: this.clickCertificationAction,
          icon: CertificationIcon,
          priority: 2,
          estimatedTimeToCompleteInMinutes: ETA.UNLOCK_SUBJECT,
        },
        {
          title: 'Proof of identity',
          subtitle: this.photoIdAction.subtitle,
          status: this.photoIdAction.status,
          onClick: this.togglePhotoUploadModal,
          icon: PersonCardIcon,
          priority: 3,
          estimatedTimeToCompleteInMinutes: ETA.PROOF_OF_ID,
        },
      ]
    },

    partnerKeysThatRequirePhotoId() {
      return config.partnerKeysThatRequirePhotoId
    },

    safetyScreeningActions() {
      return !this.user.volunteerPartnerOrg ||
        this.partnerKeysThatRequirePhotoId.includes(
          this.user.volunteerPartnerOrg
        )
        ? this.openVolunteerApprovalAccountActions
        : this.partnerVolunteerApprovalAccountActions
    },

    openVolunteerApprovalAccountActions() {
      const accountActions = [
        {
          title: 'Background information',
          subtitle: this.hasCompletedBackgroundInfo
            ? 'Completed'
            : 'Fill out form',
          status: this.hasCompletedBackgroundInfo ? 'complete' : 'not-started',
          onClick: this.goToBackgroundInfo,
          icon: PersonIcon,
          priority: this.hasCompletedBackgroundInfo ? 0 : 1,
        },
        {
          title: 'Proof of identity',
          subtitle: this.photoIdAction.subtitle,
          status: this.photoIdAction.status,
          onClick: this.togglePhotoUploadModal,
          icon: PersonCardIcon,
          priority: this.addSortPriorityNum(this.photoIdAction.status),
        },
      ]

      return accountActions.sort((a, b) => a.priority - b.priority)
    },

    partnerVolunteerApprovalAccountActions() {
      const accountActions = [
        {
          title: 'Background information',
          subtitle: this.hasCompletedBackgroundInfo
            ? 'Completed'
            : 'Fill out form',
          status: this.hasCompletedBackgroundInfo ? 'complete' : 'not-started',
          onClick: this.goToBackgroundInfo,
          icon: PersonIcon,
          priority: this.hasCompletedBackgroundInfo ? 0 : 1,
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

      return accountActions.sort((a, b) => a.priority - b.priority)
    },

    onboardingAccountActions() {
      const onboardingActions = [
        {
          title: 'Complete Intro to UPchieve',
          subtitle: this.trainingAction.subtitle,
          status: this.trainingAction.status,
          onClick: this.clickUpchieve101Action,
          icon: TrainingIcon,
          priority: this.addSortPriorityNum(this.trainingAction.status),
        },
        {
          title: 'Unlock a subject',
          subtitle: this.certificationAction.subtitle,
          status: this.certificationAction.status,
          onClick: this.clickCertificationAction,
          icon: CertificationIcon,
          priority: this.addSortPriorityNum(this.certificationAction.status),
        },
      ]
      return onboardingActions.sort((a, b) => a.priority - b.priority)
    },

    webNotificationsStatus() {
      return this.notificationPermission === 'granted'
        ? 'complete'
        : 'not-started'
    },
    hasSetAvailability() {
      return this.availabilityLastModifiedAt ? 'complete' : 'not-started'
    },
    hasCompletedAllNotificationActions() {
      return (
        this.webNotificationsStatus === 'complete' &&
        this.hasSetAvailability === 'complete'
      )
    },

    notificationActions() {
      return [
        {
          title: 'Enable Browser Notifications',
          subtitle:
            this.notificationPermission === 'default'
              ? 'Optional'
              : this.notificationPermission === 'denied'
                ? 'Please edit your browser settings to enable notifications'
                : 'Completed',
          status: this.webNotificationsStatus,
          onClick: this.onClickBrowserNotifications,
          icon: SimpleRingingBellIcon,
          estimatedTimeToCompleteInMinutes: 1,
        },
        {
          title: 'Sign Up for Texts',
          subtitle: this.availabilityLastModifiedAt ? 'Completed' : 'Optional',
          status: this.hasSetAvailability,
          onClick: this.onClickSignupForTextNotifications,
          icon: SquareTextIcon,
          estimatedTimeToCompleteInMinutes: 1,
        },
      ]
    },

    typeOfMilestone() {
      if (
        this.getVolunteerMilestoneSharingStudyVariant ===
        'completed-first-hour-of-tutoring'
      )
        return 'hour'
      else if (
        this.getVolunteerMilestoneSharingStudyVariant ===
        'tutored-first-three-students'
      )
        return 'students'
      return ''
    },
    hasCompletedFirstHourOfTutoring() {
      return (
        this.getVolunteerMilestoneSharingStudyVariant ===
          'completed-first-hour-of-tutoring' && this.user.hoursTutored >= 1
      )
    },
    hasTutoredFirstThreeStudents() {
      return (
        this.getVolunteerMilestoneSharingStudyVariant ===
          'tutored-first-three-students' &&
        this.user.uniqueStudentsHelpedCount >= 3
      )
    },
    showMilestoneModal() {
      return (
        !this.hasSeenMilestoneModal &&
        !this.hasSharedMilestone &&
        ((this.hasTutoredFirstThreeStudents &&
          this.typeOfMilestone === 'students') ||
          (this.typeOfMilestone === 'hour' &&
            this.hasCompletedFirstHourOfTutoring))
      )
    },
    showShareInfoModal() {
      return shouldShowShareInfoModal({
        isFeatureEnabled: this.isShowInfoOptInEnabled,
        hasChosen: this.hasSeenShareInfoModal,
        wasClosedThisVisit: this.closedShareInfoModal,
        productFlagsLoaded: this.productFlagsLoaded,
        dismissedAt: this.productFlags.shareInfoModalDismissedAt,
        numSessionsTutored: this.user.numSessionsTutored,
      })
    },
    showOnlineStatusModal() {
      return (
        !this.hasSeenOnlineStatusModal &&
        this.isVolunteerShowOnlineStatusFakeDoorEnabled
      )
    },
    volunteerInfo() {
      return volunteerDataFromUser(this.user)
    },
  },
  watch: {
    shouldShowEssayReviewCard: {
      immediate: true,
      handler(isVisible) {
        if (isVisible && this.pendingSubmissionCount === null) {
          this.loadPendingAsyncReviewCount()
        }

        if (isVisible && !this.essayReviewCardImpressionTracked) {
          this.essayReviewCardImpressionTracked = true
          AnalyticsService.captureEvent(
            EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CARD_VIEWED
          )
        }
      },
    },
    showShareInfoModal: {
      immediate: true,
      handler(isVisible) {
        if (isVisible) {
          AnalyticsService.captureEvent(EVENTS.VOLUNTEER_SAW_SHARE_INFO_MODAL)
        }
      },
    },
  },
  methods: {
    ...mapActions(useAppModalStore, { showAppModal: 'show' }),
    async loadPendingAsyncReviewCount() {
      try {
        const response = await NetworkService.getPendingAsyncReviewCount()
        this.pendingSubmissionCount = response.data.count
      } catch {
        // Keep the default card copy if the count cannot be loaded
      }
    },
    openEssayReviews() {
      AnalyticsService.captureEvent(
        EVENTS.VOLUNTEER_ASYNC_ESSAY_REVIEW_DASHBOARD_CTA_CLICKED
      )
      this.$router.push('/volunteer/essay-reviews')
    },
    sessionClickDialog(session) {
      if (!this.hasCompletedBackgroundInfo) {
        AnalyticsService.captureEvent(
          EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
          {
            subject: session.subTopic,
            step: 'complete-background-info',
          }
        )
        return this.toggleNextTaskModal({
          title: 'Background Information',
          action: () => this.goToBackgroundInfo(),
          actionText: 'Fill out form',
          actionTime: `Filling out your <b>Background Information</b> takes about <b>${ETA.BACKGROUND_INFO}
          ${ETA.BACKGROUND_INFO === 1 ? 'minute' : 'minutes'}</b>.`,
        })
      }

      if (!this.hasCompletedVolunteerTraining) {
        AnalyticsService.captureEvent(
          EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
          {
            subject: session.subTopic,
            step: 'complete-volunteer-training',
          }
        )
        return this.toggleNextTaskModal({
          title: 'Complete Intro to UPchieve',
          action: () => this.clickUpchieve101Action(),
          actionText: 'Go through our training',
          actionTime: `Completeing <b>Intro to UPchieve</b> training takes about <b>${ETA.INTRO_TO_UPC} ${ETA.INTRO_TO_UPC === 1 ? 'minute' : 'minutes'}</b>.`,
        })
      }

      if (!this.user.certifications[session.subTopic].passed) {
        AnalyticsService.captureEvent(
          EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
          {
            subject: session.subTopic,
            step: 'subject-certification',
          }
        )
        return this.toggleNextTaskModal({
          title: 'Unlock a Subject',
          action: () => this.goToSubjectCert(session),
          actionText: `Unlock ${session.subjectDisplayName}`,
          actionTime: `Unlocking <b>${session.subjectDisplayName}</b> takes about <b>${ETA.UNLOCK_SUBJECT} ${ETA.UNLOCK_SUBJECT === 1 ? 'minute' : 'minutes'}</b>.`,
        })
      }

      if (!this.user.photoIdStatus || this.user.photoIdStatus === 'EMPTY') {
        AnalyticsService.captureEvent(
          EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
          {
            subject: session.subTopic,
            step: `upload-photo-${this.user.photoIdStatus}`,
          }
        )
        return this.togglePhotoUploadModal()
      }

      if (this.user.photoIdStatus !== 'APPROVED') {
        AnalyticsService.captureEvent(
          EVENTS.LOCKED_SESSIONS_CLICKED_UNLOCK_SUBJECT,
          {
            subject: session.subTopic,
            step: `upload-photo-${this.user.photoIdStatus}`,
          }
        )
        return this.togglePhotoUploadModal()
      }
    },
    goToSubjectCert(session) {
      if (this.isComputedUnlockSubject(session.subTopic)) {
        // These subjects require you to take multiple quizzes to unlock them.
        // Send the user to the Training page
        const route = `/training?openTo=${session.subTopic}`
        this.$router.push(route)
      } else {
        const quizSubject = this.quizSubjectToUnlock(session.subTopic)
        const route = quizRoute(quizSubject)
        this.$router.push(route)
      }
    },
    toggleDidDismissNotificationsCard() {
      AnalyticsService.captureEvent(
        EVENTS.SKIP_AVAILABILITY_REQT_CARD_DISMISSED
      )
      localStorage.setItem('DISMISSED_NOTIFICATIONS_CARD', this.user.id)
      this.notificationsCardWasDismissed = !this.notificationsCardWasDismissed
    },
    showOnboardingModal() {
      this.showAppModal({
        component: 'VolunteerOnboardingModal',
        data: { alertModal: true, acceptText: 'Get started' },
      })
    },
    toggleWelcomeModal() {
      this.showWelcomeModal = !this.showWelcomeModal
    },
    handleMilestoneModalClose() {
      localStorage.setItem('hasSharedMilestone', 'true')
      this.$store.commit('user/sharedMilestone', true)
      this.hasSeenMilestoneModal = true
    },
    togglePhotoUploadModal() {
      this.showPhotoUploadModal = !this.showPhotoUploadModal
    },
    toggleNextTaskModal(nextTask) {
      this.nextTask = nextTask ? nextTask : {}
      this.showNextTaskModal = !this.showNextTaskModal
    },
    toggleShareInfoModal() {
      this.closedShareInfoModal = true
    },
    closeOnlineStatusModal() {
      setHasSeenShowOnlineStatusModal(this.user.id)
      this.hasSeenOnlineStatusModal = true
    },
    clickCertificationAction() {
      this.$router.push('/training')
    },
    clickUpchieve101Action() {
      this.$router.push('/training/course/upchieve101')
    },
    onClickBrowserNotifications() {
      AnalyticsService.captureEvent(
        EVENTS.SKIP_AVAILABILITY_REQT_CLICKED_ENABLE_BROWSER_NOTIFICATIONS
      )
      const initialPermission = getNotificationPermission()
      if (['default', 'denied'].includes(initialPermission)) {
        Notification.requestPermission((permission) => {
          setNotificationPermission(permission)
          this.notificationPermission = permission
        })
      }
    },
    onClickSignupForTextNotifications() {
      AnalyticsService.captureEvent(
        EVENTS.SKIP_AVAILABILITY_REQT_CLICKED_SIGN_UP_FOR_TEXT_NOTIFICATIONS
      )
      this.$router.push('/calendar')
    },
    goToBackgroundInfo() {
      this.$router.push('/background-information')
    },
    addSortPriorityNum(status) {
      if (status === 'complete') return 0
      if (status === 'error') return 1
      if (status === 'in-progress') return 2
    },
  },
}
</script>

<style lang="scss" scoped>
.video-wrapper {
  margin-bottom: 24px;
  width: 80%;
  aspect-ratio: 16 / 9;

  .video {
    width: 100%;
    height: 100%;
  }
}

.btn {
  height: 60px;
  background-color: #16d2aa;
  border: none;
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 20px;
  color: white;
  line-height: 40px;

  &:hover {
    background-color: #16d2aa;
  }

  &:disabled {
    color: white;
  }

  &.rejoinSessionBtn {
    border-radius: 30px;
    width: 300px;
    margin-top: 25px;
  }
}

.volunteer-dashboard {
  --banner-overlap: 60px;

  @include flex-container(column);
  // Lets the body below pick its column layout from the width the dashboard
  // actually has (the window minus the sidebar), not the window width.
  container-type: inline-size;

  @include breakpoint-above('medium') {
    --banner-overlap: 100px;
  }

  &__body {
    position: relative;
    margin-top: calc(-1 * var(--banner-overlap));
    padding: 0 15px;

    @include child-spacing(top, 16px);
    @include child-spacing(right, 0);

    @include breakpoint-above('medium') {
      padding: 0 40px;
    }

    // Two columns only once both fit: the Students card (~380px) and the
    // Impact Summary card (~554px) at their narrowest, plus the gap and padding.
    @container (min-width: 1060px) {
      @include child-spacing(top, 0);
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      align-items: start;
      grid-auto-flow: dense;

      > *:nth-child(odd) {
        grid-column: 1;
      }

      > *:nth-child(even) {
        grid-column: 2;
        // This only really works for current configuration
        // of 3 or less cards, where the left column cards
        // are longer than the right column.
        //
        // We are telling the right column card (there's only 1
        // ever in it right now) to take up the space of two cell-rows.
        // The next spot available, then, for the third card (in left column)
        // is still in that second row of the _first_ column,
        // meaning we don't get the big gap.
        //
        // `masonry` is still experimental, but hopefully it's more
        // widely used by the time we need an extra card. If not,
        // we can be hyper-specific about number of cells each child
        // should take up.
        grid-row-end: span 2;
      }

      &--essay-review > *:nth-child(n) {
        grid-column: auto;
        grid-row-end: auto;
      }
    }
  }
}

.notifications-button-container {
  display: flex;
  flex-direction: row;
  align-self: flex-end;
}

.notifications-button {
  @include flex-container(row, flex-end);
  margin-bottom: 1.4em;
}

.dashboard-notice {
  background: $c-warning-orange;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 500;
  margin: 20px 0 -20px;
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
}

.rejoin-session-container {
  text-align: center;
}
</style>
