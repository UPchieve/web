<template>
  <div class="HeaderTemplate">
    <div v-if="mobileMode" class="menu-container">
      <!-- TOOD: Also show notification if has assignment? -->
      <activity-dot
        v-if="hasUnreadProgressOverviewReports && isStudent"
        class="menu-notification"
      />
      <hamburger-button
        :class="{ white: headerComponent !== DefaultHeader }"
        data-testid="mobile-header-hamburger"
        id="mobile-hamburger-btn"
      />
    </div>
    <component :is="headerComponent" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { useProgressReportsStore } from '@/stores/progress-reports'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAppHeaderStore } from '@/stores/app/header'
import ActivityDot from '@/components/ActivityDot.vue'
import BannedHeader from '@/components/App/AppHeader/BannedHeader.vue'
import DefaultHeader from '@/components/App/AppHeader/DefaultHeader.vue'
import IncentiveBannerHeader from '@/components/App/AppHeader/IncentiveBannerHeader.vue'
import HamburgerButton from '@/components/App/AppHeader/HamburgerButton.vue'
import RejoinSessionHeader from '@/components/App/AppHeader/RejoinSessionHeader.vue'
import SessionHeader from '@/components/App/AppHeader/SessionHeader.vue'
import VerificationHeader from '@/components/App/AppHeader/VerificationHeader.vue'
import WaitingPeriodHeader from '@/components/App/AppHeader/WaitingPeriodHeader.vue'

const route = useRoute()
const { setIsShown } = useAppHeaderStore()
const { mobileMode } = storeToRefs(useAppStore())
const { hasCooldown, isSessionAlive } = storeToRefs(useSessionStore())
const { hasUnreadProgressOverviewReports } = storeToRefs(
  useProgressReportsStore()
)
const { isIncentiveBannerEnabled } = storeToRefs(useFeatureFlagsStore())
const { user, isStudent } = storeToRefs(useUserStore())

const isSessionView = computed(() => route.name === 'SessionView')
const isFeedbackView = computed(() => route.name === 'FeedbackView')
const showBannedHeader = computed(() => user.value?.banType === 'complete')
const showInSessionHeader = computed(
  () => isSessionView.value || isFeedbackView.value
)
const showIncentiveBannerHeader = computed(
  () => isStudent.value && isIncentiveBannerEnabled.value
)
const showVerificationHeader = computed(() => !user.value.emailVerified)

const headerComponent = computed(() => {
  if (showBannedHeader.value) {
    return BannedHeader
  }

  if (showInSessionHeader.value) {
    setIsShown(isSessionView.value ? !mobileMode.value : true)
    return SessionHeader
  }

  if (isSessionAlive.value) {
    return RejoinSessionHeader
  }

  if (hasCooldown.value) {
    return WaitingPeriodHeader
  }

  if (showIncentiveBannerHeader.value) {
    return IncentiveBannerHeader
  }

  if (showVerificationHeader.value) {
    return VerificationHeader
  }

  return DefaultHeader
})
</script>

<style lang="scss" scoped>
.HeaderTemplate {
  @include bind-app-header-height(height);
  @include flex-container(row, space-between, center);

  background-color: white;
  border-radius: 0px 0px 20px 20px;
  width: 100%;

  position: fixed;
  top: 0;
  left: 0;
  z-index: get-z('header');

  overflow: hidden;

  @include breakpoint-above('medium') {
    border-radius: 0;
    box-shadow: 0px 4px 10px rgba(0, 0, 0, 0.05);
  }
}

.menu-container {
  left: 15px;
  position: absolute;
  fill: var(--text-color);

  .menu-notification {
    height: 10px;
    position: absolute;
    right: -5px;
    top: 0;
    width: 10px;
  }

  .white {
    fill: white;
  }
}
</style>
