import { expect, test } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useAppStore } from '@/stores/app'
import { useAppHeaderStore } from '@/stores/app/header'
import { useSessionStore } from '@/stores/session'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import AppHeader from '@/components/App/AppHeader/index.vue'
import BannedHeader from '@/components/App/AppHeader/BannedHeader.vue'
import DefaultHeader from '@/components/App/AppHeader/DefaultHeader.vue'
import IncentiveBannerHeader from '@/components/App/AppHeader/IncentiveBannerHeader.vue'
import RejoinSessionHeader from '@/components/App/AppHeader/RejoinSessionHeader.vue'
import SessionHeader from '@/components/App/AppHeader/SessionHeader.vue'
import VerificationHeader from '@/components/App/AppHeader/VerificationHeader.vue'
import WaitingPeriodHeader from '@/components/App/AppHeader/WaitingPeriodHeader.vue'

type HeaderOptions = {
  banType: string
  emailVerified: boolean
  hasCooldown: boolean
  isIncentiveBannerEnabled: boolean
  isSessionAlive: boolean
  mobileMode: boolean
  routeName: string
}

const getWrapper = async (params: Partial<HeaderOptions> = {}) => {
  const options = {
    banType: 'none',
    emailVerified: true,
    hasCooldown: false,
    isIncentiveBannerEnabled: false,
    isSessionAlive: false,
    mobileMode: false,
    routeName: 'LoginView',
    ...params,
  }

  useFeatureFlagsStore().toggleFlags[POSTHOG_FEATURE_FLAGS.INCENTIVE_BANNER] =
    options.isIncentiveBannerEnabled
  useSessionStore().cooldownMinutes = options.hasCooldown ? 1 : 0
  useSessionStore().setSession(
    options.isSessionAlive ? { createdAt: new Date().toISOString() } : {}
  )

  useAppStore().mobileMode = options.mobileMode

  useUserStore().setUser({
    userType: 'student',
    emailVerified: options.emailVerified,
    banType: options.banType,
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        name: options.routeName,
        component: { template: '<div />' },
      },
    ],
  })
  await router.push('/')

  return shallowMount(AppHeader, { global: { plugins: [router] } })
}

test('renders BannedHeader if the user is banned before anything else', async () => {
  const wrapper = await getWrapper({
    banType: 'complete',
    emailVerified: false,
    hasCooldown: true,
    isIncentiveBannerEnabled: true,
    isSessionAlive: true,
    routeName: 'SessionView',
  })

  const c = wrapper.findComponent(BannedHeader)
  expect(c.exists()).toBe(true)
})

test.each([
  ['renders', true, false],
  ['does not show', false, true],
])(
  '%s SessionHeader when user is in a session and mobileMode=%s',
  async (_, mobileMode, isShown) => {
    const wrapper = await getWrapper({
      emailVerified: false,
      hasCooldown: true,
      isIncentiveBannerEnabled: true,
      isSessionAlive: true,
      mobileMode,
      routeName: 'SessionView',
    })

    const c = wrapper.findComponent(SessionHeader)
    expect(c.exists()).toBe(true)
    expect(useAppHeaderStore().isShown).toBe(isShown)
  }
)

test.each([true, false])(
  'renders SessionHeader when user is on feedback and mobileMode=%s',
  async (mobileMode) => {
    const wrapper = await getWrapper({
      emailVerified: false,
      hasCooldown: true,
      isIncentiveBannerEnabled: true,
      isSessionAlive: true,
      mobileMode,
      routeName: 'FeedbackView',
    })

    const c = wrapper.findComponent(SessionHeader)
    expect(c.exists()).toBe(true)
    expect(useAppHeaderStore().isShown).toBe(true)
  }
)

test('renders RejoinSessionHeader when user is not in session and session is active', async () => {
  const wrapper = await getWrapper({
    emailVerified: false,
    hasCooldown: true,
    isIncentiveBannerEnabled: true,
    isSessionAlive: true,
  })

  const c = wrapper.findComponent(RejoinSessionHeader)
  expect(c.exists()).toBe(true)
})

test('renders WaitingPeriodHeader when user has a cooldown', async () => {
  const wrapper = await getWrapper({
    emailVerified: false,
    hasCooldown: true,
    isIncentiveBannerEnabled: true,
  })

  const c = wrapper.findComponent(WaitingPeriodHeader)
  expect(c.exists()).toBe(true)
})

test('renders IncentiveBannerHeader when incentive banner enabled', async () => {
  const wrapper = await getWrapper({
    emailVerified: false,
    isIncentiveBannerEnabled: true,
  })

  const c = wrapper.findComponent(IncentiveBannerHeader)
  expect(c.exists()).toBe(true)
})

test('renders VerificationHeader when email not verified', async () => {
  const wrapper = await getWrapper({
    emailVerified: false,
  })

  const c = wrapper.findComponent(VerificationHeader)
  expect(c.exists()).toBe(true)
})

test('renders DefaultHeader when no other header state activated', async () => {
  const wrapper = await getWrapper()

  const c = wrapper.findComponent(DefaultHeader)
  expect(c.exists()).toBe(true)
})
