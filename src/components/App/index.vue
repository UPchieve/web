<template>
  <AppTheme>
    <div id="app" class="App">
      <Celebration />
      <ion-app>
        <ion-content>
          <refresh-app-alert v-if="doMountRefreshAppAlert" />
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
            <attention-boxes v-if="isReadyToTutor" />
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

<script>
import { mapState as mapPiniaState, mapActions as mapPiniaActions } from 'pinia'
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
import AttentionBoxes from '@/components/AttentionBoxes.vue'
import { socket } from '@/socket'
import sound from '@/assets/audio/alert.mp3'
import RefreshAppAlert from '@/views/RefreshAppAlert.vue'
import Celebration from '@/components/Celebration.vue'
import getNotificationPermission from '@/utils/get-notification-permission'
import { EVENTS, MAX_MOBILE_MODE_WIDTH } from '@/consts'
import RouteLoadingIndicator from '@/components/RouteLoadingIndicator.vue'
import AppTheme from './AppTheme.vue'
import UserService from '@/services/UserService'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const MOBILE_MODE_QUERY = `(max-width: ${MAX_MOBILE_MODE_WIDTH}px)`

export default {
  name: 'App',
  components: {
    RefreshAppAlert,
    AppHeader,
    AppSidebar,
    AppModal,
    AppBanner,
    AttentionBoxes,
    IonApp,
    IonContent,
    Celebration,
    RouteLoadingIndicator,
    AppTheme,
  },
  data() {
    return {
      audioAlert: new Audio(sound),
      docHiddenProperty: '',
      checkForUpdateIntervalId: null,
      mobileModeMediaQuery: null,
    }
  },
  async created() {
    // Listen for resize event
    window.addEventListener('resize', this.handleResize)
    this.mobileModeMediaQuery = window.matchMedia(MOBILE_MODE_QUERY)
    this.mobileModeMediaQuery.addEventListener(
      'change',
      this.handleMobileModeChange
    )
    this.handleMobileModeChange(this.mobileModeMediaQuery)
    this.handleResize()

    this.setVisibilityListener()

    if (window.matchMedia(REDUCED_MOTION_QUERY).matches) {
      this.setPrefersReducedMotion(true)
    }
    window
      .matchMedia(REDUCED_MOTION_QUERY)
      .addEventListener('change', this.updateMotionPreference)
  },
  mounted() {
    if (this.mobileMode) {
      Gleap.hide()
    }
    this.setNewWaitingStudentAudioElement(this.audioAlert)
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.handleResize)
    this.mobileModeMediaQuery?.removeEventListener(
      'change',
      this.handleMobileModeChange
    )
    clearInterval(this.checkForUpdateIntervalId)
    window
      .matchMedia(REDUCED_MOTION_QUERY)
      .removeEventListener('change', this.updateMotionPreference)
  },
  methods: {
    ...mapPiniaActions(useAppStore, [
      'setPrefersReducedMotion',
      'setFadeInContent',
      'windowResize',
      'mobileModeChange',
      'updateWebPageVisibility',
    ]),
    ...mapPiniaActions(useSubjectsStore, ['getSubjects', 'getTopics']),
    ...mapPiniaActions(useProductFlagsStore, ['getUserProductFlags']),
    ...mapPiniaActions(useSessionStore, [
      'fetchLatestSession',
      'fetchSession',
      'updateHadASession',
      'updatePrevSessionSubject',
    ]),
    ...mapPiniaActions(useSocketStore, ['connect']),
    ...mapPiniaActions(useDirectMessagesStore, ['fetchUnreadDMs']),
    ...mapPiniaActions(useProgressReportsStore, [
      'getProgressReportOverviewSubjectStats',
    ]),
    ...mapPiniaActions(useAmericaCountsVolunteerStore, ['maybeJoin']),
    ...mapPiniaActions(useVolunteerStore, [
      'setNewWaitingStudentAudioElement',
      'handleIncomingSessions',
      'startPollingStats',
      'stopPollingStats',
    ]),
    ...mapPiniaActions(useAppBannerStore, {
      showBanner: 'show',
      hideBanner: 'hide',
    }),
    endFade() {
      this.setFadeInContent(false)
    },
    updateMotionPreference(e) {
      this.setPrefersReducedMotion(e.matches)
    },
    handleResize() {
      this.windowResize({
        width: window.innerWidth,
        height: window.innerHeight,
      })
    },
    handleMobileModeChange({ matches }) {
      this.mobileModeChange(matches)
    },
    setVisibilityListener() {
      let visibilityChange
      // Opera 12.10 and Firefox 18 and later support
      if (typeof document.hidden !== 'undefined') {
        this.docHiddenProperty = 'hidden'
        visibilityChange = 'visibilitychange'
      } else if (typeof document.msHidden !== 'undefined') {
        this.docHiddenProperty = 'msHidden'
        visibilityChange = 'msvisibilitychange'
      } else if (typeof document.webkitHidden !== 'undefined') {
        this.docHiddenProperty = 'webkitHidden'
        visibilityChange = 'webkitvisibilitychange'
      }

      document.addEventListener(visibilityChange, this.handleVisibilityChange)
    },
    async handleVisibilityChange() {
      this.updateWebPageVisibility(Boolean(document[this.docHiddenProperty]))

      // recheck to work around throttled or frozen timers while tab was hidden
      if (!document[this.docHiddenProperty]) {
        this.maybeJoin()
      }
    },
    emitList({ retryCount = 0, maxRetries = 5 }) {
      let isAcknowledged = false
      let timeoutId = null

      socket.emit('list', null, (response) => {
        if (response.status === 200) {
          isAcknowledged = true
          clearTimeout(timeoutId)
          this.handleIncomingSessions({
            context: this,
            sessions: response.sessions,
          })
          return
        }

        LoggerService.noticeError(
          `Unable to fetch list of sessions for user ${this.user.id}: server responded ${response.status}`
        )

        // Don't bother retrying if the user is unauthorized.
        if (response.status === 403) {
          isAcknowledged = true
          clearTimeout(timeoutId)
        }
      })

      const delay = Math.pow(2, retryCount) * 500
      timeoutId = setTimeout(() => {
        if (isAcknowledged) return

        if (retryCount < maxRetries) {
          this.emitList({
            retryCount: retryCount + 1,
            maxRetries,
          })
        } else {
          LoggerService.noticeError(
            `Max retry attempts reached, unable to fetch list of sessions for user: ${this.user.id}`
          )
        }
      }, delay)
    },
  },
  computed: {
    ...mapPiniaState(useAppHeaderStore, { showHeader: 'isShown' }),
    ...mapPiniaState(useAppSidebarStore, { showSidebar: 'isShown' }),
    ...mapPiniaState(useProductFlagsStore, { productFlags: 'flags' }),
    ...mapPiniaState(useAppModalStore, { showModal: 'isShown' }),
    ...mapPiniaState(useAppBannerStore, {
      bannerIsShown: 'isShown',
      bannerComponent: 'component',
    }),
    ...mapPiniaState(useAppStore, [
      'isWebPageHidden',
      'fadeInContent',
      'mobileMode',
    ]),
    ...mapPiniaState(useSubjectsStore, ['subjects', 'topics']),
    ...mapPiniaState(useVolunteerStore, ['isReadyToTutor']),
    ...mapPiniaState(useSocketStore, ['isConnected', 'messageData']),
    ...mapPiniaState(useSessionStore, ['session', 'isSessionAlive']),
    ...mapPiniaState(useUserStore, {
      user: 'user',
      userAuthenticated: 'isAuthenticated',
      isVolunteer: 'isVolunteer',
      isStudent: 'isStudent',
      isStudentVolunteer: 'isStudentVolunteer',
      shouldForceStudentMode: 'shouldForceStudentMode',
      isTeacher: 'isTeacher',
      getUserPropsForAnalytics: 'getUserPropsForAnalytics',
    }),
    doMountRefreshAppAlert() {
      return this.$route.name !== 'SessionView'
    },
    isSocketReadyToGetWaitingStudents() {
      return (
        this.isConnected &&
        this.isVolunteer &&
        !!this.user.isApproved &&
        this.user.banType !== 'complete' &&
        this.user.banType !== 'shadow'
      )
    },
  },
  watch: {
    async user(currentUserValue, previousUserValue) {
      const nowLoggedIn = currentUserValue.id && !previousUserValue.id
      if (nowLoggedIn) {
        if (!this.isConnected) {
          this.connect()
        }

        const userProps = this.getUserPropsForAnalytics()
        await AnalyticsService.identify(currentUserValue.id, userProps)
        FeatureFlagService.setPersonPropertiesForFlags(userProps)
        LoggerService.identify(currentUserValue.id)

        await this.getUserProductFlags()

        if (this.shouldForceStudentMode) {
          await UserService.switchActiveRole('student')
          const toast = await toastController.create({
            message:
              'Your Coach account is under review. You currently only have access to Student mode.',
            duration: 6000,
            position: 'bottom',
          })
          await toast.present()
        }

        if (this.mobileMode && this.isStudent) {
          this.showBanner({
            component: 'MobileAppNoticeBanner',
          })
        }

        if (this.isStudent) {
          this.fetchLatestSession()
        }

        if (Object.entries(this.subjects).length === 0) this.getSubjects()

        if (!this.topics.length) {
          this.getTopics()
        }

        if (this.isVolunteer) {
          useSessionOfferStore().loadQueueStatus()
          this.startPollingStats()
        }

        this.getProgressReportOverviewSubjectStats()

        // We're gathering initial data for PostHog since we cannot backfill and know who previously
        // granted web notification permissions. We'll be removing this after a couple of weeks
        if (getNotificationPermission() === 'granted')
          AnalyticsService.captureEvent(
            EVENTS.USER_HAS_GRANTED_WEB_NOTIFICATION_PERMISSION
          )

        //Chrome extension experiment; We want to track users who clicked the extension
        if (this.$route.query?.utm_medium === 'upchieve_chrome_extension') {
          AnalyticsService.captureEvent(EVENTS.CHROME_EXTENSION_CLICKED, {
            utm_source: this.$route.query?.utm_source
              ? this.$route.query.utm_source
              : 'general-educational-site',
            utm_content: this.$route.query?.utm_content
              ? this.$route.query.utm_content
              : 'extension',
          })
        }

        this.fetchUnreadDMs()
      } else if (!currentUserValue.id && previousUserValue.id) {
        this.stopPollingStats()
      } else if (currentUserValue.id) {
        const userProps = this.getUserPropsForAnalytics()
        AnalyticsService.updateUser(userProps)
      }
    },
    /**
     * This is a workaround for MobileAppNoticeBanner.vue not properly watching "mobileMode".
     * Hides the MobileAppNoticeBanner if not in mobile mode
     */
    mobileMode(isMobileMode) {
      if (!isMobileMode && this.bannerComponent === 'MobileAppNoticeBanner')
        this.hideBanner()
    },

    /**
     * On route transition, fetch current session.
     * @todo: Fetch these much less frequently (only once).
     * @todo: Consolidate with the logic in router.
     * @todo: Consolidate with latestSession.
     */
    $route(to, from) {
      // Capture PostHog pageviews on route transitions
      if (to.path !== from.path) {
        posthog.capture('$pageview')
      }
      if (to.path !== '/logout' && this.userAuthenticated) {
        if (!this.isTeacher) {
          this.fetchSession()
        }
      }
    },
    session(currentValue, prevValue) {
      const hadASession = !currentValue.id && prevValue.id
      if (hadASession) {
        this.updateHadASession(true)
        this.updatePrevSessionSubject(prevValue.subTopic)
      }
    },
    isSocketReadyToGetWaitingStudents(isReady) {
      if (isReady) {
        this.emitList({ retryCount: 0, maxRetries: 5 })
      }
    },
    messageData(data) {
      if (!data) return
      this.fetchUnreadDMs()
    },
  },
}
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
</style>
