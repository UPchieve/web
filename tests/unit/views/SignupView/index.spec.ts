import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import SignupView from '@/views/SignupView/index.vue'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

const SlotOnly = defineComponent({
  setup(_props, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const stubPage = { render: () => h('div') }

const stubs = {
  RouterLink: true,
  FormPageTemplate: SlotOnly,
  SignUpForms: { render: () => h('div', { 'data-testid': 'sign-up-forms' }) },
  StudentForm: { render: () => h('div', { 'data-testid': 'student-form' }) },
}

async function mountAt(path: string, flags: object = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/sign-up/:userType?/:step?', component: stubPage },
      { path: '/join/:inviteCode/:userType?', component: stubPage },
      { path: '/partner/:studentPartnerOrgKey/:userType', component: stubPage },
    ],
  })
  await router.push(path)
  useFeatureFlagsStore().$patch({ toggleFlags: flags } as never)
  const wrapper = mount(SignupView, { global: { plugins: [router], stubs } })
  await flushPromises()
  return { wrapper, router }
}

describe('SignupView', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(
      undefined as never
    )
  })

  test.each([
    {
      name: 'student',
      path: '/sign-up/student/eligibility',
      flags: {},
      shown: 'student-form',
    },
    {
      name: 'student on the new flow',
      path: '/sign-up/student/eligibility',
      flags: { [POSTHOG_FEATURE_FLAGS.USE_NEW_SIGN_UP_FLOW]: true },
      shown: 'sign-up-forms',
    },
    {
      name: 'student on a Great Schools link',
      path: '/partner/great-schools/student',
      flags: {},
      shown: 'sign-up-forms',
    },
    {
      name: 'teacher',
      path: '/sign-up/teacher/eligibility',
      flags: {},
      shown: 'sign-up-forms',
    },
    {
      name: 'volunteer',
      path: '/sign-up/volunteer/account',
      flags: {},
      shown: 'sign-up-forms',
    },
    { name: 'nobody yet', path: '/sign-up', flags: {}, shown: 'studentCard' },
  ])('shows the $name page', async ({ path, flags, shown }) => {
    const { wrapper } = await mountAt(path, flags)

    expect(wrapper.find(`[data-testid="${shown}"]`).exists()).toBe(true)
  })

  test('hides the student card when student sign-ups are disabled', async () => {
    const { wrapper } = await mountAt('/sign-up', {
      [POSTHOG_FEATURE_FLAGS.DISABLE_STUDENT_CREATION]: true,
    })

    expect(wrapper.find('[data-testid="studentCard"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="volunteerCard"]').exists()).toBe(true)
  })

  test('carries the destination when choosing volunteer signup', async () => {
    const { wrapper, router } = await mountAt('/sign-up?redirect=/groups/apply')
    await wrapper.get('[data-testid="volunteerCard"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.redirect).toBe('/groups/apply')
  })

  test.each([
    { card: 'studentCard', to: '/sign-up/student/eligibility' },
    { card: 'volunteerCard', to: '/sign-up/volunteer/account' },
    { card: 'teacherCard', to: '/sign-up/teacher/eligibility' },
  ])('$card routes to $to', async ({ card, to }) => {
    const { wrapper, router } = await mountAt('/sign-up')

    await wrapper.get(`[data-testid="${card}"]`).trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(to)
  })

  test('greets a referred visitor and remembers the code', async () => {
    vi.spyOn(NetworkService, 'getReferredBy').mockResolvedValue({
      user: { id: 'u1', firstName: 'jORDAN' },
    })

    const { wrapper } = await mountAt('/sign-up?referral=abc')

    expect(wrapper.text()).toContain('Jordan invited you to UPchieve!')
    expect(window.localStorage.getItem('upcReferredByCode')).toBe('abc')
  })

  test('keeps the default greeting for an unknown referral code', async () => {
    vi.spyOn(NetworkService, 'getReferredBy').mockResolvedValue({})

    const { wrapper } = await mountAt('/sign-up?referral=zzz')

    expect(wrapper.text()).toContain('Welcome to UPchieve!')
    expect(window.localStorage.getItem('upcReferredByCode')).toBeNull()
  })
})
