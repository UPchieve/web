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
          data-testid="essay-review-card"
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
          data-testid="combined-checklist-card"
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
          data-testid="onboarding-checklist-card"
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
        data-testid="notifications-card"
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

    <JoinedTeamModal
      v-if="joinedTeamCode && group?.groupInfo?.name"
      @close-modal="() => (joinedTeamCode = '')"
      :teamCode="joinedTeamCode"
      :teamName="group.groupInfo.name"
    />

    <PhotoUploadModal
      v-if="showPhotoUploadModal"
      :closeModal="togglePhotoUploadModal"
    />

    <VolunteerWelcomeModal
      v-if="showWelcomeModal"
      :closeModal="toggleWelcomeModal"
    />

    <ShareMilestoneModal
      v-if="showMilestoneModal"
      :closeModal="handleMilestoneModalClose"
      :typeOfMilestone="typeOfMilestone"
    />
    <NextTaskModal
      v-if="showNextTaskModal && nextTask"
      :closeModal="toggleNextTaskModal"
      :nextTask="nextTask"
    />
    <VolunteerShareInfoModal
      v-if="showShareInfoModal"
      :closeModal="toggleShareInfoModal"
      :info="volunteerInfo"
    />

    <ShowOnlineStatusModal
      v-if="showOnlineStatusModal"
      :closeModal="closeOnlineStatusModal"
    />
    <CoachAvailabilitySharingModal :blocked="hasOpenDashboardModal" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore } from '@/stores/session'
import PhotoUploadModal from './PhotoUploadModal.vue'
import NextTaskModal from './NextTaskModal.vue'
import VolunteerWelcomeModal from '@/views/DashboardView/VolunteerDashboard/VolunteerWelcomeModal.vue'
import SquareTextIcon from '@/assets/square-text-icon.svg?component'
import VerificationIcon from '@/assets/verification.svg'
import OnboardingIcon from '@/assets/onboarding.svg'
import RingingNotificationBellIcon from '@/assets/icons/ringing-notification-bell.svg'
import ShareMilestoneModal from '@/views/DashboardView/VolunteerDashboard/ShareMilestoneModal.vue'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import TaskCard from '@/components/TaskCard.vue'
import ListSessionsCard from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessionsCard.vue'
import JoinedTeamModal from './JoinedTeamModal.vue'
import ImpactSummaryCard from '@/components/ImpactSummaryCard.vue'
import VolunteerShareInfoModal from '@/components/VolunteerShareInfoModal.vue'
import ShowOnlineStatusModal from './ShowOnlineStatusModal.vue'
import { useChapterContext } from '@/composables/useChapterContext'
import { useLockedSessionClick } from '@/composables/useLockedSessionClick'
import { useEssayReviewCard } from '@/composables/useEssayReviewCard'
import { useNotificationsCard } from '@/composables/useNotificationsCard'
import { useVolunteerChecklist } from '@/composables/useVolunteerChecklist'
import { useVolunteerDashboardPrompts } from '@/composables/useVolunteerDashboardPrompts'
import VolunteerDashboardBanner from '@/views/DashboardView/VolunteerDashboard/VolunteerDashboardBanner.vue'
import { nthsDestination } from '@/views/NTHS/nths-route-helpers'
import NameChapterCard from './NameChapterCard.vue'
import CoachAvailabilitySharingModal from './CoachAvailabilitySharingModal.vue'

const { user } = storeToRefs(useUserStore())
const { group } = useChapterContext()
const { downtimeBannerMessage, isCombinedOnboardingChecklistEnabled } =
  storeToRefs(useFeatureFlagsStore())
const { isFirstDashboardVisit } = storeToRefs(useSessionStore())

const showWelcomeModal = ref(false)
const joinedTeamCode = ref('')

function toggleWelcomeModal() {
  showWelcomeModal.value = !showWelcomeModal.value
}

const { shouldShowEssayReviewCard, essayReviewActions } = useEssayReviewCard()
const shouldShowNameChapterCard = computed(() => nthsDestination() === 'create')
const {
  notificationsCardWasDismissed,
  shouldShowNotificationsCard,
  notificationActions,
  toggleDidDismissNotificationsCard,
} = useNotificationsCard()
const {
  typeOfMilestone,
  showMilestoneModal,
  showShareInfoModal,
  showOnlineStatusModal,
  volunteerInfo,
  handleMilestoneModalClose,
  toggleShareInfoModal,
  closeOnlineStatusModal,
} = useVolunteerDashboardPrompts()
const checklist = useVolunteerChecklist()
const {
  showPhotoUploadModal,
  approvalCardSubheader,
  combinedCardSubheader,
  combinedActions,
  safetyScreeningActions,
  onboardingAccountActions,
  togglePhotoUploadModal,
} = checklist
const { showNextTaskModal, nextTask, toggleNextTaskModal, sessionClickDialog } =
  useLockedSessionClick(checklist)

const hasOpenDashboardModal = computed(
  () =>
    showPhotoUploadModal.value ||
    showWelcomeModal.value ||
    showMilestoneModal.value ||
    (showNextTaskModal.value && !!nextTask.value) ||
    showShareInfoModal.value ||
    showOnlineStatusModal.value
)

if (isFirstDashboardVisit.value) {
  toggleWelcomeModal()
}

if (localStorage.getItem('isSSOSignUpRedirect')) {
  AnalyticsService.registerVolunteer(user.value)
  AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED, {
    verificationMethod: VERIFICATION_METHOD.EMAIL,
  })

  localStorage.removeItem('isSSOSignUpRedirect')
}

const storedJoinedTeamCode = localStorage.getItem('joinedTeamCode')
if (storedJoinedTeamCode) {
  joinedTeamCode.value = storedJoinedTeamCode
  localStorage.removeItem('joinedTeamCode')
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
