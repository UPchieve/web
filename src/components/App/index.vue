<template>
  <AppTheme>
    <div id="app" class="App">
      <Celebration />
      <ion-app>
        <ion-content>
          <refresh-app-alert v-if="$route.name !== 'SessionView'" />
          <route-loading-indicator />
          <app-header v-show="showHeader" />
          <app-sidebar v-if="showSidebar" />
          <app-modal v-if="showModal" />
          <app-banner v-if="bannerIsShown" />
          <div
            :class="{
              'App-router-view-wrapper': true,
              'App-router-view-wrapper--header': showHeader,
              'App-router-view-wrapper--sidebar': showSidebar,
            }"
          >
            <div
              :class="['coach-dock', { 'coach-dock--header': showHeader }]"
              v-if="showCoachDock"
            >
              <QueueDrawer v-if="showQueueDrawer" />
              <attention-boxes />
            </div>
            <router-view v-slot="{ Component, route }">
              <component
                :is="Component"
                :key="route.meta.disableComponentReuse ? route.path : undefined"
                :class="{ 'fade-in': fadeInContent }"
                @animationend="endFade"
              />
            </router-view>
          </div>
        </ion-content>
      </ion-app>
    </div>
  </AppTheme>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppStore } from '@/stores/app'
import { useAppHeaderStore } from '@/stores/app/header'
import { useAppBannerStore } from '@/stores/app/banner'
import { useAppSidebarStore } from '@/stores/app/sidebar'
import { useAppModalStore } from '@/stores/app/modal'
import { useProductFlagsStore } from '@/stores/product-flags'
import { useSessionStore } from '@/stores/session'
import { useAmericaCountsVolunteerStore } from '@/stores/america-counts-volunteer'
import { useSessionOfferStore } from '@/stores/session-offer'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSocketStore } from '@/stores/socket'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useProgressReportsStore } from '@/stores/progress-reports'
import { IonApp, IonContent, toastController } from '@ionic/vue'
import Gleap from 'gleap'
import posthog from 'posthog-js'
import '@/scss/main.scss'
import AppHeader from './AppHeader/index.vue'
import AppSidebar from './AppSidebar/index.vue'
import AppModal from './AppModal/index.vue'
import AppBanner from './AppBanner/index.vue'
import AnalyticsService from '@/services/AnalyticsService'
import FeatureFlagService from '@/services/FeatureFlagService'
import LoggerService from '@/services/LoggerService'
import type { Session } from '@/services/SessionService'
import AttentionBoxes from '@/components/AttentionBoxes.vue'
import { socket } from '@/socket'
import SessionAlertSound from '@/assets/audio/alert.mp3'
import SessionOfferAlertSound from '@/assets/audio/session-offer-alert.mp3'
import RefreshAppAlert from '@/views/RefreshAppAlert.vue'
import Celebration from '@/components/Celebration.vue'
import getNotificationPermission from '@/utils/get-notification-permission'
import { EVENTS, MAX_MOBILE_MODE_WIDTH } from '@/consts'
import RouteLoadingIndicator from '@/components/RouteLoadingIndicator.vue'
import AppTheme from './AppTheme.vue'
import { showToast } from '@/utils/toast'
import UserService from '@/services/UserService'
import QueueDrawer from '@/views/Queue/QueueDrawer.vue'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const MOBILE_MODE_QUERY = `(max-width: ${MAX_MOBILE_MODE_WIDTH}px)`

type LegacyHiddenDocument = Document & {
  msHidden?: boolean
  webkitHidden?: boolean
}
type DocHiddenProperty = 'hidden' | 'msHidden' | 'webkitHidden'

const router = useRouter()

const appStore = useAppStore()
const { fadeInContent, mobileMode } = storeToRefs(appStore)
const subjectsStore = useSubjectsStore()
const { subjects, topics } = storeToRefs(subjectsStore)
const productFlagsStore = useProductFlagsStore()
const sessionStore = useSessionStore()
const { session } = storeToRefs(sessionStore)
const socketStore = useSocketStore()
const { isConnected, messageData } = storeToRefs(socketStore)
const directMessagesStore = useDirectMessagesStore()
const progressReportsStore = useProgressReportsStore()
const americaCountsVolunteerStore = useAmericaCountsVolunteerStore()
const volunteerStore = useVolunteerStore()
const bannerStore = useAppBannerStore()
const { isShown: bannerIsShown, component: bannerComponent } =
  storeToRefs(bannerStore)
const { isShown: showHeader } = storeToRefs(useAppHeaderStore())
const { isShown: showSidebar } = storeToRefs(useAppSidebarStore())
const { isShown: showModal } = storeToRefs(useAppModalStore())
const userStore = useUserStore()
const {
  user,
  isAuthenticated: userAuthenticated,
  isVolunteer,
  isStudent,
  shouldForceStudentMode,
  isTeacher,
} = storeToRefs(userStore)

const sessionAlertSound = new Audio(SessionAlertSound)
const sessionOfferAlertSound = new Audio(SessionOfferAlertSound)
let docHiddenProperty: DocHiddenProperty | null = null
let mobileModeMediaQuery: MediaQueryList | null = null

// The coach dock only exists for a logged-in user in coach mode. Logging out
// clears the user and switching to student mode changes their userType, so
// either one unmounts the dock and everything in it.
const showCoachDock = computed(
  () => userAuthenticated.value && isVolunteer.value
)

// The drawer may only be open in the coach dock, and never during a session.
const canShowQueueDrawer = computed(
  () => showCoachDock.value && !sessionStore.isSessionAlive
)

// Only coaches who clicked the popout button should see the drawer.
const showQueueDrawer = computed(
  () => canShowQueueDrawer.value && appStore.hasQueueDrawer
)

// Whenever the drawer can't be shown (logged out, student mode, or in a
// session), close it for good rather than just hiding it. Then it never comes
// back on its own after the next login, the switch back to coach mode, or the
// end of the session: only another click on the popout button opens it.
watch(
  [canShowQueueDrawer, () => appStore.hasQueueDrawer],
  ([canShow, isOpen]) => {
    if (!canShow && isOpen) appStore.setHasQueueDrawer(false)
  }
)

const isSocketReadyToGetWaitingStudents = computed(
  () =>
    isConnected.value &&
    isVolunteer.value &&
    !!user.value.isApproved &&
    user.value.banType !== 'complete' &&
    user.value.banType !== 'shadow'
)

function endFade() {
  appStore.setFadeInContent(false)
}

function updateMotionPreference(e: MediaQueryListEvent) {
  appStore.setPrefersReducedMotion(e.matches)
}

function handleResize() {
  appStore.windowResize({
    width: window.innerWidth,
    height: window.innerHeight,
  })
}

function handleMobileModeChange({ matches }: { matches: boolean }) {
  appStore.mobileModeChange(matches)
}

function isDocumentHidden() {
  if (!docHiddenProperty) return false
  return Boolean((document as LegacyHiddenDocument)[docHiddenProperty])
}

async function handleVisibilityChange() {
  appStore.updateWebPageVisibility(isDocumentHidden())

  // recheck to work around throttled or frozen timers while tab was hidden
  if (!isDocumentHidden()) {
    americaCountsVolunteerStore.maybeJoin()
  }
}

function setVisibilityListener() {
  const legacyDocument: LegacyHiddenDocument = document
  let visibilityChange = ''
  // Opera 12.10 and Firefox 18 and later support
  if (typeof document.hidden !== 'undefined') {
    docHiddenProperty = 'hidden'
    visibilityChange = 'visibilitychange'
  } else if (typeof legacyDocument.msHidden !== 'undefined') {
    docHiddenProperty = 'msHidden'
    visibilityChange = 'msvisibilitychange'
  } else if (typeof legacyDocument.webkitHidden !== 'undefined') {
    docHiddenProperty = 'webkitHidden'
    visibilityChange = 'webkitvisibilitychange'
  }

  document.addEventListener(visibilityChange, handleVisibilityChange)
}

type ListResponse = { status: number; sessions: Session[] }

function emitList({ retryCount = 0, maxRetries = 5 }) {
  let isAcknowledged = false

  const delay = Math.pow(2, retryCount) * 500
  const timeoutId = setTimeout(() => {
    if (isAcknowledged) return

    if (retryCount < maxRetries) {
      emitList({
        retryCount: retryCount + 1,
        maxRetries,
      })
    } else {
      LoggerService.noticeError(
        `Max retry attempts reached, unable to fetch list of sessions for user: ${user.value.id}`
      )
    }
  }, delay)

  socket.emit('list', null, (response: ListResponse) => {
    if (response.status === 200) {
      isAcknowledged = true
      clearTimeout(timeoutId)
      volunteerStore.handleIncomingSessions({
        context: { $router: router },
        sessions: response.sessions,
      })
      return
    }

    LoggerService.noticeError(
      `Unable to fetch list of sessions for user ${user.value.id}: server responded ${response.status}`
    )

    // Don't bother retrying if the user is unauthorized.
    if (response.status === 403) {
      isAcknowledged = true
      clearTimeout(timeoutId)
    }
  })
}

watch(user, async (currentUserValue, previousUserValue) => {
  const nowLoggedIn = currentUserValue.id && !previousUserValue.id
  if (nowLoggedIn) {
    if (!isConnected.value) {
      socketStore.connect()
    }

    const userProps = userStore.getUserPropsForAnalytics()
    await AnalyticsService.identify(currentUserValue.id, userProps)
    FeatureFlagService.setPersonPropertiesForFlags(userProps)
    LoggerService.identify(currentUserValue.id)

    await productFlagsStore.getUserProductFlags()

    if (shouldForceStudentMode.value) {
      await UserService.switchActiveRole('student')
      const toast = await toastController.create({
        message:
          'Your Coach account is under review. You currently only have access to Student mode.',
        duration: 6000,
        position: 'bottom',
      })
      await toast.present()
    }

    if (mobileMode.value && isStudent.value) {
      bannerStore.show({
        component: 'MobileAppNoticeBanner',
      })
    }

    if (isStudent.value) {
      sessionStore.fetchLatestSession()
    }

    if (Object.entries(subjects.value).length === 0) subjectsStore.getSubjects()

    if (!topics.value.length) {
      subjectsStore.getTopics()
    }

    if (isVolunteer.value) {
      useSessionOfferStore().loadQueueStatus()
      volunteerStore.startPollingStats()
    }

    progressReportsStore.getProgressReportOverviewSubjectStats()

    // We're gathering initial data for PostHog since we cannot backfill and know who previously
    // granted web notification permissions. We'll be removing this after a couple of weeks
    if (getNotificationPermission() === 'granted')
      AnalyticsService.captureEvent(
        EVENTS.USER_HAS_GRANTED_WEB_NOTIFICATION_PERMISSION
      )

    //Chrome extension experiment; We want to track users who clicked the extension
    const { query } = router.currentRoute.value
    if (query?.utm_medium === 'upchieve_chrome_extension') {
      AnalyticsService.captureEvent(EVENTS.CHROME_EXTENSION_CLICKED, {
        utm_source: query?.utm_source
          ? query.utm_source
          : 'general-educational-site',
        utm_content: query?.utm_content ? query.utm_content : 'extension',
      })
    }

    directMessagesStore.fetchUnreadDMs()
  } else if (!currentUserValue.id && previousUserValue.id) {
    volunteerStore.stopPollingStats()
  } else if (currentUserValue.id) {
    const userProps = userStore.getUserPropsForAnalytics()
    AnalyticsService.updateUser(userProps)
  }
})

/**
 * This is a workaround for MobileAppNoticeBanner.vue not properly watching "mobileMode".
 * Hides the MobileAppNoticeBanner if not in mobile mode
 */
watch(mobileMode, (isMobileMode) => {
  if (!isMobileMode && bannerComponent.value === 'MobileAppNoticeBanner')
    bannerStore.hide()
})

/**
 * On route transition, fetch current session.
 * @todo: Fetch these much less frequently (only once).
 * @todo: Consolidate with the logic in router.
 * @todo: Consolidate with latestSession.
 */
watch(
  () => router.currentRoute.value,
  (to, from) => {
    // Capture PostHog pageviews on route transitions
    if (to.path !== from.path) {
      posthog.capture('$pageview')
    }
    if (to.path !== '/logout' && userAuthenticated.value) {
      if (!isTeacher.value) {
        sessionStore.fetchSession()
      }
    }
  }
)

watch(session, (currentValue, prevValue) => {
  const hadASession = !currentValue.id && prevValue.id
  if (hadASession) {
    sessionStore.updateHadASession(true)
    sessionStore.updatePrevSessionSubject(prevValue.subTopic)
  }
})

watch(isSocketReadyToGetWaitingStudents, (isReady) => {
  if (isReady) {
    emitList({ retryCount: 0, maxRetries: 5 })
  }
})

watch(messageData, (data) => {
  if (!data) return
  directMessagesStore.fetchUnreadDMs()
})

window.addEventListener('resize', handleResize)
mobileModeMediaQuery = window.matchMedia(MOBILE_MODE_QUERY)
mobileModeMediaQuery.addEventListener('change', handleMobileModeChange)
handleMobileModeChange(mobileModeMediaQuery)
handleResize()

setVisibilityListener()

if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
  appStore.setPrefersReducedMotion(true)
}
window
  .matchMedia(REDUCED_MOTION_QUERY)
  .addEventListener('change', updateMotionPreference)

onMounted(() => {
  const ssoNotLinkedToast = sessionStorage.getItem('ssoNotLinkedToast')
  if (ssoNotLinkedToast) {
    sessionStorage.removeItem('ssoNotLinkedToast')
    void showToast(ssoNotLinkedToast)
  }
  if (mobileMode.value) {
    Gleap.hide()
  }
  volunteerStore.setNewWaitingStudentAudioElement(sessionAlertSound)
  volunteerStore.setSessionOfferAudioElement(sessionOfferAlertSound)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  mobileModeMediaQuery?.removeEventListener('change', handleMobileModeChange)
  window
    .matchMedia(REDUCED_MOTION_QUERY)
    .removeEventListener('change', updateMotionPreference)
})
</script>

<style lang="scss">
%LargeButton {
  border: 1px solid rgba(0, 0, 0, 0); // for consistent button size
  border-radius: 20px;
  padding: 9px 23px; // subtracted 1px for border
  display: inline-flex;
}
</style>

<style lang="scss" scoped>
ion-content {
  --background: transparent;
  font-family: $font-family-default;
  font-display: swap;
}

.fade-in {
  animation: fadeInContent 350ms ease forwards;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

@keyframes fadeInContent {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.App {
  height: 100%;
}

.App-router-view-wrapper {
  height: 100%;

  &--header {
    @include bind-app-header-height(padding-top);
  }

  &--sidebar {
    @include bind-app-sidebar-width(padding-left, 0);
  }
}

.coach-dock {
  // positioning
  z-index: get-z('coach dock');
  position: fixed;
  top: 0;
  right: 24px;
  bottom: 24px;

  // layout
  display: flex;
  flex-direction: column;
  justify-content: flex-end; // children stack from the bottom
  padding-top: 24px;
  align-items: flex-end;
  gap: 16px;

  // the empty part of the dock shouldn't block clicks on the page.
  // have children of this opt back into pointer-events!!
  pointer-events: none;

  @include breakpoint-below('small') {
    left: 12px;
    right: 12px;
    align-items: stretch;
  }

  // keep last: overrides `top: 0` above
  &--header {
    @include bind-app-header-height(top);
  }
}
</style>
