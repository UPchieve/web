<template>
  <div v-if="!isAutoFlowUser" class="SidebarLinks">
    <template v-if="route.path.indexOf('/onboarding') !== -1"></template>

    <div v-else-if="authenticated" class="uc-column justify-between h-full">
      <div class="top">
        <sidebar-link
          v-if="isStudent && isStandaloneAiEnabled"
          to="/ai-tutor-conversations"
          text="Request AI help"
          emphasized
        >
          <chat-bot-icon class="icon keep-original-color" />
        </sidebar-link>
        <sidebar-link
          v-if="!isTeacher"
          to="/dashboard"
          text="Dashboard"
          test-id="dashboard-sidebar-link"
          id="dashboard-sidebar-link"
        >
          <home-icon class="icon" />
        </sidebar-link>

        <sidebar-link
          v-else
          to="/dashboard"
          text="My Classes"
          id="my-classes-sidebar-link"
        >
          <book-icon class="icon" />
        </sidebar-link>

        <sidebar-link
          v-if="isStudent"
          to="/sessions/progress"
          text="My Progress"
          class="SidebarLinks__container"
          test-id="my-progress-sidebar-link"
          id="my-progress-sidebar-link"
        >
          <your-progress-icon class="icon" />
          <activity-dot
            v-if="hasUnreadProgressOverviewReports"
            class="SidebarLinks__notification"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isStudent"
          to="/classes"
          text="My Classes"
          id="student-my-classes-sidebar-link"
        >
          <book-icon class="icon" />
          <activity-dot
            v-if="hasIncompleteAssignments"
            class="SidebarLinks__notification"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isStudent"
          to="/journeys"
          text="My Journeys"
          id="journeys-sidebar-link"
        >
          <compass-icon class="icon compass-icon" />
        </sidebar-link>

        <sidebar-link
          v-if="isStudent"
          to="/my-coaches"
          text="My Coaches"
          id="my-coaches-sidebar-link"
        >
          <star-icon class="icon star-icon keep-original-color" />
          <activity-dot
            v-if="hasUnreadDirectMessages"
            class="SidebarLinks__notification"
            label="New messages"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isVolunteer"
          to="/training"
          text="Training"
          test-id="training-link"
          id="training-sidebar-link"
        >
          <graduation-cap-icon class="icon" />
        </sidebar-link>

        <sidebar-link
          v-if="isVolunteer"
          to="/calendar"
          text="Schedule"
          test-id="calendar-sidebar-link"
          id="calendar-sidebar-link"
        >
          <calendar-icon class="icon" />
        </sidebar-link>

        <sidebar-link
          v-if="isStudent && productFlags.impactStudyEnrollmentAt"
          to="/rewards"
          text="Rewards"
          id="rewards-sidebar-link"
        >
          <rewards-sidebar-icon class="icon star-icon keep-original-color" />
        </sidebar-link>

        <sidebar-link
          v-if="isVolunteer"
          :onClick="openAmbassadorReferralModal"
          text="Level Up Impact"
          id="volunteer-referral-sidebar-link"
        >
          <refer-friend-icon class="icon" />
        </sidebar-link>

        <!-- A plain @click binds SidebarLink's onClick prop, which renders a div in place of the router link. -->
        <sidebar-link
          v-if="nthsSidebarLink"
          :to="nthsSidebarLink.to"
          :text="nthsSidebarLink.text"
          id="nths-group-sidebar-link"
          @click.capture="nthsSidebarLinkClicked"
        >
          <groups-icon class="icon" />
          <activity-dot
            v-if="nthsDotLabel"
            data-testid="nths-dot"
            class="SidebarLinks__notification"
            :label="nthsDotLabel"
            :title="nthsDotLabel"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isAdmin"
          to="/admin"
          text="Admin"
          id="admin-sidebar-link"
        >
          <folder-icon class="icon" />
        </sidebar-link>
        <sidebar-link
          v-if="shouldShowStudentToVolunteerHoursPage"
          to="/volunteer-hours"
          :text="studentToVolunteerHoursLabel"
          id="hour-calculator-modal-link"
        >
          <calculator-icon class="icon" />
          <activity-dot
            v-if="!hasSeenCalculator"
            class="SidebarLinks__notification"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isVolunteer && isMessagesForCoachesEnabled"
          to="/messages"
          text="Messages"
          id="messages-sidebar-link"
        >
          <messages-icon class="icon messages-icon" />
          <activity-dot
            v-if="hasUnreadDirectMessages"
            class="SidebarLinks__notification"
            label="New messages"
          />
        </sidebar-link>

        <sidebar-link
          v-if="isVolunteer || isStudent"
          to="/sessions/history"
          text="Session History"
          id="session-history-sidebar-link"
        >
          <clock-icon class="icon" />
          <bell-icon v-if="hasUnreadDMs" class="SidebarLinks__bell-icon" />
        </sidebar-link>
      </div>

      <div class="bottom">
        <div class="SidebarLinks-about">About UPchieve</div>
        <sidebar-link
          to="/contact"
          text="Contact us"
          id="contact-us-sidebar-link"
        >
          <hand-wave-icon class="icon hand-wave-icon" />
        </sidebar-link>
        <sidebar-link
          v-if="
            isVolunteer && !getNthsCommunityLink && showGeneralCircleCommunity
          "
          :to="config.coachCircleCommunity"
          text="Community"
          :openNewTab="true"
          id="community-sidebar-link"
        >
          <circle-community-icon class="icon keep-original-color" />
        </sidebar-link>
        <sidebar-link
          v-if="isVolunteer && getNthsCommunityLink"
          :to="getNthsCommunityLink"
          text="Community"
          :openNewTab="true"
          :onClick="circleCommunityClickedEvent"
          id="circle-community-sidebar-link"
        >
          <circle-community-icon class="icon keep-original-color" />
        </sidebar-link>
      </div>
    </div>
    <AmbassadorReferralModal
      v-if="ambassadorReferralModalIsOpen"
      :closeModal="closeAmbassadorReferralModal"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useNthsStore } from '@/stores/nths'
import { useProgressReportsStore } from '@/stores/progress-reports'
import SidebarLink from './SidebarLink.vue'
import BookIcon from '@/assets/icons/open_book_icon.svg'
import CalendarIcon from '@/assets/icons/calendar_icon.svg'
import ClockIcon from '@/assets/icons/clock_icon.svg'
import CalculatorIcon from '@/assets/icons/calculator.svg'
import FolderIcon from '@/assets/icons/folder_icon.svg'
import GraduationCapIcon from '@/assets/icons/graduation_cap_icon.svg'
import HandWaveIcon from '@/assets/icons/hand-wave.svg'
import StarIcon from '@/assets/icons/star_icon.svg'
import HomeIcon from '@/assets/icons/home_icon.svg'
import ReferFriendIcon from '@/assets/icons/refer_friend_icon.svg'
import GroupsIcon from '@/assets/icons/groups_icon.svg'
import CircleCommunityIcon from '@/assets/circle-community-icon.svg'
import YourProgressIcon from '@/assets/icons/trending_up_icon.svg'
import RewardsSidebarIcon from '@/assets/icons/star_icon.svg'
import CompassIcon from '@/assets/compass.svg'
import AnalyticsService from '@/services/AnalyticsService'
import ActivityDot from '@/components/ActivityDot.vue'
import ChatBotIcon from '@/assets/chat-bot-icon.svg'
import BellIcon from '@/assets/BellIcon.svg'
import MessagesIcon from '@/assets/messages_icon.svg'
import { EVENTS } from '@/consts'
import { getIncompleteAssignments } from '@/utils/student-assignments-utils'
import {
  nthsDestination,
  NTHS_DESTINATION_LABELS,
  NTHS_DESTINATION_PATHS,
} from '@/views/NTHS/nths-route-helpers'
import { renewalDotLabel } from '@/services/NTHSRenewalService'
import config from '@/config'

const AmbassadorReferralModal = defineAsyncComponent(
  () => import('@/views/AmbassadorReferralModal.vue')
)

const props = defineProps<{
  authenticated?: boolean
  numberOfStudentClasses?: string
}>()

const route = useRoute()
const { mobileMode } = storeToRefs(useAppStore())
const { flags: productFlags } = storeToRefs(useProductFlagsStore())
const { isCollapsed: isSidebarCollapsed } = storeToRefs(useAppSidebarStore())
const {
  isDisableStudentsJoinSlackCommunityEnabled,
  isDisabledSlackButtonForUnapprovedVolunteersEnabled,
  shouldShowStudentToVolunteerHoursPage,
  studentToVolunteerHoursPageVariant,
  aiTutor,
  isDirectMessagesEnabled,
  isMessagesForCoachesEnabled,
} = storeToRefs(useFeatureFlagsStore())
const {
  user,
  isAutoFlowUser,
  isVolunteer,
  hasVolunteerRole,
  isStudent,
  isTeacher,
  isAdmin,
  userType,
} = storeToRefs(useUserStore())
const { hasUnreadProgressOverviewReports } = storeToRefs(
  useProgressReportsStore()
)
const { hasUnreadDMs, hasUnreadDirectMessages } = storeToRefs(
  useDirectMessagesStore()
)
const {
  isGroupMemberOnly: isNthsGroupMemberOnly,
  hasAdminRole: hasNthsAdminRole,
  renewalDotPrompt: nthsRenewalDotPrompt,
  hasSeenApplicationPage: hasSeenNthsApplicationPage,
} = storeToRefs(useNthsStore())
const { fetchNthsData } = useNthsStore()
const { fetchUnreadDirectMessages } = useDirectMessagesStore()

const ambassadorReferralModalIsOpen = ref(false)

const shouldFetchUnreadDirectMessages = computed(
  () => props.authenticated && isDirectMessagesEnabled.value
)
const studentToVolunteerHoursLabel = computed(() => {
  if (hasVolunteerRole.value) return 'Volunteer Hours'
  return studentToVolunteerHoursPageVariant.value === 'honor-society'
    ? 'Join Honor Society'
    : 'Volunteer Hours'
})
const hasSeenCalculator = computed(() => {
  if (shouldShowStudentToVolunteerHoursPage.value) {
    void route.path // run this each time the route changes
    const userIds: string[] = JSON.parse(
      localStorage.getItem('has-seen-volunteer-calculator') ?? '[]'
    )
    return userIds.includes(user.value.id)
  }
  return true
})
const nthsSidebarDestination = computed(() => {
  if (!hasVolunteerRole.value) return undefined
  return nthsDestination()
})
const isNthsApplyLinkShown = computed(() => {
  if (mobileMode.value && isSidebarCollapsed.value) return false
  return nthsSidebarDestination.value === 'apply'
})
const nthsSidebarLink = computed(() => {
  const destination = nthsSidebarDestination.value
  if (!destination) return undefined
  return {
    to: NTHS_DESTINATION_PATHS[destination],
    text: NTHS_DESTINATION_LABELS[destination],
  }
})
const shouldShowNthsChapterCreationDot = computed(
  () => nthsSidebarDestination.value === 'create'
)
const nthsDotLabel = computed(() => {
  if (nthsSidebarDestination.value === 'apply') {
    return hasSeenNthsApplicationPage.value ? undefined : 'Apply to NTHS'
  }
  if (shouldShowNthsChapterCreationDot.value) {
    return 'Create your NTHS chapter'
  }
  return renewalDotLabel(nthsRenewalDotPrompt.value)
})
const isNthsChapterCreationDotShown = computed(() => {
  if (mobileMode.value && isSidebarCollapsed.value) return false
  return shouldShowNthsChapterCreationDot.value
})
const isStandaloneAiEnabled = computed(
  () =>
    typeof aiTutor.value === 'string' && aiTutor.value.includes('stand-alone')
)
const hasIncompleteAssignments = computed(
  () => !!getIncompleteAssignments(user.value.studentAssignments).length
)
const showGeneralCircleCommunity = computed(
  () =>
    !isDisableStudentsJoinSlackCommunityEnabled.value &&
    !isDisabledSlackButtonForUnapprovedVolunteersEnabled.value
)
const getNthsCommunityLink = computed(() => {
  if (!user.value.isApproved) {
    return undefined
  }
  if (hasNthsAdminRole.value) {
    return config.nths.presidentCircleCommunity
  } else if (isNthsGroupMemberOnly.value) {
    return config.nths.membersOnlyCircleCommunity
  }

  return undefined
})

// Fires before the route switches a student-mode user to coach mode, so
// userType is the role they clicked from.
function nthsSidebarLinkClicked() {
  AnalyticsService.captureEvent(EVENTS.NTHS_SIDEBAR_LINK_CLICKED, {
    destination: nthsSidebarDestination.value,
    userType: userType.value,
  })
}
function circleCommunityClickedEvent() {
  AnalyticsService.captureEvent(EVENTS.NTHS_CIRCLE_COMMUNITY_LINK_CLICKED, {
    isNthsAdmin: hasNthsAdminRole.value,
  })
}
function openAmbassadorReferralModal() {
  AnalyticsService.captureEvent(
    EVENTS.USER_CLICKED_LEVEL_UP_IMPACT_SIDEBAR_LINK,
    { userType: userType.value }
  )
  ambassadorReferralModalIsOpen.value = true
}
function closeAmbassadorReferralModal() {
  AnalyticsService.captureEvent(EVENTS.REFERRAL_MODAL_CLOSE)
  ambassadorReferralModalIsOpen.value = false
}

watch(hasUnreadProgressOverviewReports, (newVal, prevVal) => {
  if (newVal && !prevVal)
    AnalyticsService.captureEvent(
      EVENTS.PROGRESS_REPORT_SIDEBAR_INDICATOR_SHOWN
    )
})
watch(
  isNthsApplyLinkShown,
  (isShown) => {
    if (isShown) {
      AnalyticsService.captureEvent(EVENTS.NTHS_SIDEBAR_APPLY_LINK_SHOWN, {
        destination: 'apply',
        userType: userType.value,
      })
    }
  },
  { immediate: true }
)
watch(
  isNthsChapterCreationDotShown,
  (isShown) => {
    if (isShown) {
      AnalyticsService.captureEvent(EVENTS.NTHS_CHAPTER_CREATION_DOT_SHOWN, {
        destination: 'create',
        userType: userType.value,
      })
    }
  },
  { immediate: true }
)
// Unread messages are counted for the active role only, so refetch when a
// student-volunteer switches between student and coach mode
watch(
  [shouldFetchUnreadDirectMessages, userType],
  ([shouldFetch]) => {
    if (shouldFetch) fetchUnreadDirectMessages()
  },
  { immediate: true }
)

if (import.meta.env.NODE_ENV !== 'test') {
  fetchNthsData()
}
</script>

<style lang="scss" scoped>
.SidebarLinks {
  @include flex-container(column, space-between);
  height: 100%;
  padding: 20px;

  .top {
    @include flex-container(column);
    @include child-spacing(top, 15px);
    margin-bottom: 30px;
  }

  .bottom {
    @include flex-container(column);
    @include child-spacing(top, 15px);
    margin-bottom: 100px;
  }

  &-about {
    @include font-category('body');
    color: var(--secondary-text-color);
    margin-top: 40px;
    text-align: left;
  }

  &__container {
    position: relative;
  }

  &__notification {
    order: 3;
    margin-left: 0.4em;
  }

  &__bell-icon {
    order: 3;
    height: 20px;
    width: 20px;
    margin-left: 0.4em;
  }
}

.icon {
  margin-right: 0.8em;
  height: 24px;
  width: 24px;
}

:deep(.SidebarLink .icon) {
  color: var(--text-color);
}
:deep(.SidebarLink .icon:not(.keep-original-color) path) {
  fill: var(--text-color);
}
:deep(.SidebarLink.SidebarLink--active .icon:where(:not(.star-icon)) path) {
  fill: $c-success-green;
}
:deep(.SidebarLink--active .star-icon path) {
  stroke: $c-success-green;
}
:deep(.SidebarLink .icon.hand-wave-icon path) {
  fill: none;
  stroke: var(--text-color);
}
:deep(.SidebarLink .hand-wave-icon g) {
  stroke: none;
}
:deep(.SidebarLink .icon.messages-icon path) {
  fill: none;
}
:deep(.SidebarLink--active .icon.messages-icon) {
  color: $c-success-green;
}

:deep(.SidebarLink--active .icon.compass-icon) {
  color: $c-success-green;
}
</style>
