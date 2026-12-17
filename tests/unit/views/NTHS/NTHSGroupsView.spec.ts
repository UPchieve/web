import NTHSGroupsView from '@/views/NTHS/NTHSGroupsView.vue'
import { VolunteerOccupations } from '@/services/VolunteerService'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ModalService from '@/services/ModalService'
import LoggerService from '@/services/LoggerService'
import { defineComponent, h, onMounted } from 'vue'
import { useAppModalStore } from '@/stores/app/modal'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import { impact, nthsGroup } from '../../fixtures/nths'
import { injectChapterImpact } from '@/composables/useChapterImpact'
import type { NTHSRenewalPrompt, Role } from '@/services/NTHSGroupService'
import { getNTHSGroupActions } from '@/services/NetworkService'
import { saveOrientationProgress } from '@/components/NTHS/Orientation/orientationProgress'

type UserOverrides = {
  occupation?: string[] | null
  isOnboardedAndApproved?: boolean
  renewalPrompt?: NTHSRenewalPrompt
}

const getImpact = vi.fn()
const homeMounted = vi.fn()
vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  getNTHSGroupActions: vi.fn().mockResolvedValue({
    groupActions: [{ actionName: 'ATTENDED ORIENTATION' }],
  }),
  getNTHSChapterImpact: (groupId: string) => getImpact(groupId),
}))

const fetchNthsData = vi.fn()
const refreshNTHSGroups = vi.fn()

function storeFor(roleName: Role, userOverrides: UserOverrides = {}) {
  const nths = useNthsStore()
  nths.NTHSGroups = [
    nthsGroup({
      groupInfo: {
        id: 'group-123',
        name: 'Test Chapter',
        inviteCode: 'ABC123',
      },
      memberInfo: { roleName },
      renewal: userOverrides.renewalPrompt
        ? {
            prompt: userOverrides.renewalPrompt,
            closesOn: '2027-09-30',
            successorConfirmationOn: '2027-08-01',
          }
        : undefined,
    }),
  ]
  vi.spyOn(nths, 'fetchNthsData').mockImplementation(fetchNthsData)
  vi.spyOn(nths, 'refreshNTHSGroups').mockImplementation(refreshNTHSGroups)
  useUserStore().setUser({
    id: 'user-1',
    referralCode: 'PERSON123',
    userType: 'volunteer',
    isOnboarded: userOverrides.isOnboardedAndApproved ?? true,
    isApproved: true,
    // A member who isn't a high-school student or isn't ready to tutor has
    // the whole tab strip hidden behind a callout, which is a separate gate
    // from admin/member tab visibility - keep it out of the way here.
    occupation:
      userOverrides.occupation === undefined
        ? [VolunteerOccupations.HIGH_SCHOOL_STUDENT]
        : userOverrides.occupation,
  })
}

function setOccupation(occupation: string[]) {
  useUserStore().setUser({
    ...useUserStore().user,
    occupation,
  })
}

function removeCoachFromChapter() {
  useNthsStore().setNTHSGroups([])
  return []
}

async function getWrapper(
  initialPath: string,
  roleName: Role = 'admin',
  userOverrides: UserOverrides = {}
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/dashboard', component: { template: '<div />' } },
      {
        path: '/groups/home',
        name: 'NTHSHomeView',
        component: {
          setup() {
            onMounted(homeMounted)
            const { impact } = injectChapterImpact()
            return () =>
              h(
                'div',
                { 'data-testid': 'routed-home-hours' },
                impact.value?.schoolYearToDate.hoursTutored
              )
          },
        },
      },
      { path: '/groups/to-do', component: { template: '<div />' } },
      {
        // This test asserts on the routed view's content, so it needs a
        // render function; a template-string stub renders nothing without a
        // runtime template compiler, unlike the untested route stubs above.
        path: '/groups/manage',
        component: {
          render: () => h('div', { 'data-testid': 'routed-manage' }),
        },
      },
      {
        path: '/groups/resources',
        component: defineComponent({
          emits: ['replay-orientation'],
          setup(_props, { emit }) {
            return () =>
              h(
                'button',
                { onClick: () => emit('replay-orientation') },
                'Review'
              )
          },
        }),
      },
      {
        path: '/groups/orientation',
        name: 'NTHSOrientationView',
        component: { render: () => null },
      },
    ],
  })
  router.push(initialPath)
  await router.isReady()

  storeFor(roleName, userOverrides)
  const wrapper = mount(NTHSGroupsView, {
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

enableAutoUnmount(afterEach)

describe('NTHSGroupsView', () => {
  beforeEach(() => {
    fetchNthsData.mockReset()
    refreshNTHSGroups.mockReset().mockResolvedValue([{}])
    useAppModalStore().hide()
    vi.restoreAllMocks()
    getImpact.mockReset().mockResolvedValue({ impact: impact() })
  })

  it('opens required orientation at its own URL and returns to the welcome screen', async () => {
    const wrapper = await getWrapper('/groups/home')
    useNthsStore().setNTHSGroupActions('group-123', [])
    await flushPromises()

    await wrapper.get('.orientation-welcome button').trigger('click')
    await flushPromises()
    expect(wrapper.vm.$route.path).toBe('/groups/orientation')
    expect(wrapper.text()).toContain('President orientation')

    await wrapper.findAll('.orientation .actions button')[0].trigger('click')
    await flushPromises()
    expect(wrapper.vm.$route.path).toBe('/groups/home')
    expect(wrapper.text()).toContain('Start your president orientation')
  })

  it('returns a replay to resources and blocks members from starting incomplete orientation', async () => {
    const wrapper = await getWrapper('/groups/resources', 'member')
    await wrapper.get('.content button').trigger('click')
    await flushPromises()
    expect(wrapper.vm.$route.fullPath).toBe(
      '/groups/orientation?from=resources'
    )

    await wrapper.findAll('.orientation .actions button')[0].trigger('click')
    await flushPromises()
    expect(wrapper.vm.$route.path).toBe('/groups/resources')

    useNthsStore().setNTHSGroupActions('group-123', [])
    await wrapper.vm.$router.push('/groups/orientation')
    await flushPromises()
    expect(wrapper.text()).toContain(
      'Your chapter president needs to complete orientation'
    )
    expect(wrapper.find('.orientation').exists()).toBe(false)
  })

  it('resumes saved progress when opening the orientation URL', async () => {
    saveOrientationProgress('group-123', 'user-1', {
      currentStep: 3,
      answers: {},
      tutorCount: 3,
      safetyAnswers: [],
      safetyChecked: false,
      conductAgreed: false,
      recruitName: '',
      recruitReason: '',
    })
    vi.mocked(getNTHSGroupActions).mockResolvedValueOnce({ groupActions: [] })
    const wrapper = await getWrapper('/groups/orientation')
    expect(wrapper.text()).toContain('What makes your chapter official?')
    localStorage.removeItem('nths-orientation:v1:group-123:user-1')
  })

  it.each<Role>(['member', 'admin'])(
    'shows a %s the standing chip and invite button with the tabs',
    async (role) => {
      const wrapper = await getWrapper('/groups/home', role)

      expect(wrapper.find('[data-testid="standing-chip"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="header-invite"]').exists()).toBe(true)
    }
  )

  it('shares the impact it loaded with the routed tab', async () => {
    const wrapper = await getWrapper('/groups/home')

    expect(wrapper.find('[data-testid="routed-home-hours"]').text()).toBe('7.5')
  })

  it('reloads the impact on each tab change', async () => {
    const wrapper = await getWrapper('/groups/home')
    expect(getImpact).toHaveBeenCalledTimes(1)
    expect(getImpact).toHaveBeenCalledWith('group-123')

    await wrapper.vm.$router.push('/groups/manage')
    await flushPromises()
    expect(getImpact).toHaveBeenCalledTimes(2)
  })

  it('copies the join link from the header', async () => {
    let copied = ''
    vi.spyOn(document, 'execCommand').mockImplementation(() => {
      copied = (document.activeElement as HTMLTextAreaElement).value
      return true
    })
    const wrapper = await getWrapper('/groups/home')

    await wrapper.get('[data-testid="header-invite"]').trigger('click')
    expect(copied).toContain('/join-team/ABC123?referral=PERSON123')
  })

  it.each([
    {
      role: 'member' as const,
      tabs: ['/groups/home', '/groups/resources'],
    },
    {
      role: 'admin' as const,
      tabs: [
        '/groups/home',
        '/groups/to-do',
        '/groups/resources',
        '/groups/manage',
      ],
    },
  ])('shows $role exactly these tabs, in order', async ({ role, tabs }) => {
    const wrapper = await getWrapper('/groups/home', role)

    const hrefs = wrapper
      .findAll('nav.tabs a')
      .map((tab) => tab.attributes('href'))
    expect(hrefs).toEqual(tabs)
  })

  // This gate is the only thing on the client stopping an uncleared member
  // from rendering the tab strip or the routed view.
  describe('the page content gate', () => {
    it.each([
      {
        name: 'a plain member with no high-school occupation',
        role: 'member' as const,
        overrides: { occupation: [] },
        hidden: true,
      },
      {
        name: 'a plain member who is not ready to tutor',
        role: 'member' as const,
        overrides: { isOnboardedAndApproved: false },
        hidden: true,
      },
      {
        name: 'an admin with no high-school occupation',
        role: 'admin' as const,
        overrides: { occupation: [] },
        hidden: true,
      },
      {
        name: 'an admin with high school who is not ready to tutor',
        role: 'admin' as const,
        overrides: { isOnboardedAndApproved: false },
        hidden: false,
      },
    ])(
      'gates the tabs and routed view behind a warning for $name',
      async ({ role, overrides, hidden }) => {
        const wrapper = await getWrapper('/groups/manage', role, overrides)

        expect(wrapper.find('[data-testid="hide-page-content"]').exists()).toBe(
          hidden
        )
        expect(wrapper.find('nav.tabs').exists()).toBe(!hidden)
        expect(wrapper.find('[data-testid="header-invite"]').exists()).toBe(
          !hidden
        )
        expect(getImpact).toHaveBeenCalledTimes(hidden ? 0 : 1)
        expect(wrapper.find('[data-testid="routed-manage"]').exists()).toBe(
          !hidden
        )
      }
    )

    it('hides the chip and invite button once the notice replaces the tabs', async () => {
      const wrapper = await getWrapper('/groups/home', 'member')
      expect(wrapper.find('[data-testid="standing-chip"]').exists()).toBe(true)

      setOccupation([])
      await flushPromises()

      expect(wrapper.find('[data-testid="hide-page-content"]').exists()).toBe(
        true
      )
      expect(wrapper.find('[data-testid="standing-chip"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="header-invite"]').exists()).toBe(false)
    })
  })

  describe('the high school notice', () => {
    // A plain member is also not ready to tutor here: the high school notice
    // must win over the onboarding one.
    const roles = [
      { role: 'admin' as const, ready: {} },
      { role: 'member' as const, ready: { isOnboardedAndApproved: false } },
    ]
    it.each(
      [
        {
          name: 'no occupation',
          overrides: { occupation: [] },
          text: "We don't have your occupation on file yet",
          button: 'Add background info',
          path: '/background-information',
        },
        {
          name: 'a missing occupation',
          overrides: { occupation: null },
          text: "We don't have your occupation on file yet",
          button: 'Add background info',
          path: '/background-information',
        },
        {
          name: 'occupations without high school',
          overrides: { occupation: [VolunteerOccupations.UNDERGRAD_STUDENT] },
          text: "Your profile says you're not in high school",
          button: 'Update profile',
          path: '/profile',
        },
      ].flatMap((c) => roles.map((r) => ({ ...c, ...r })))
    )(
      'offers the right link and leaving to a $role with $name',
      async ({ role, ready, overrides, text, button, path }) => {
        const wrapper = await getWrapper('/groups/home', role, {
          ...overrides,
          ...ready,
        })
        const notice = wrapper.get('[data-testid="hide-page-content"]')
        expect(notice.text()).toContain(text)
        expect(notice.text()).not.toMatch(/removed/i)

        const buttons = notice.findAll('button')
        expect(buttons.map((b) => b.text())).toEqual([button, 'Leave chapter'])
        await buttons[0].trigger('click')
        await flushPromises()
        expect(wrapper.vm.$router.currentRoute.value.path).toBe(path)
      }
    )

    it('opens the self-leave confirmation', async () => {
      const spy = vi
        .spyOn(ModalService, 'showLeaveTeamModal')
        .mockImplementation(() => undefined as never)
      const wrapper = await getWrapper('/groups/home', 'admin', {
        occupation: [],
      })
      await wrapper.findAll('button')[1].trigger('click')
      expect(spy).toHaveBeenCalledWith({
        isRemovingSelf: true,
        memberToRemove: { userId: 'user-1', nthsGroupId: 'group-123' },
      })
    })

    it('clears the notice once a high school occupation is saved', async () => {
      const wrapper = await getWrapper('/groups/manage', 'member', {
        occupation: [],
      })
      expect(wrapper.find('[data-testid="hide-page-content"]').exists()).toBe(
        true
      )
      setOccupation([VolunteerOccupations.HIGH_SCHOOL_STUDENT])
      await flushPromises()

      expect(wrapper.find('[data-testid="hide-page-content"]').exists()).toBe(
        false
      )
      expect(wrapper.find('[data-testid="routed-manage"]').exists()).toBe(true)
    })
  })

  describe('renewal', () => {
    it('keeps the headquarters view mounted when changing chapter tabs', async () => {
      homeMounted.mockClear()
      const wrapper = await getWrapper('/groups/home')
      expect(homeMounted).toHaveBeenCalledTimes(1)
      await wrapper.vm.$router.push('/groups/manage')
      await flushPromises()
      await wrapper.vm.$router.push('/groups/home')
      await flushPromises()
      expect(homeMounted).toHaveBeenCalledTimes(1)
      expect(wrapper.find('[data-testid="routed-home-hours"]').exists()).toBe(
        true
      )
    })

    it('refreshes the chapter list on mount and on each tab change', async () => {
      const wrapper = await getWrapper('/groups/home')
      expect(refreshNTHSGroups).toHaveBeenCalledTimes(1)

      await wrapper.vm.$router.push('/groups/manage')
      await flushPromises()
      await wrapper.vm.$router.push('/groups/home')
      await flushPromises()

      expect(refreshNTHSGroups).toHaveBeenCalledTimes(3)
      expect(fetchNthsData).not.toHaveBeenCalled()
    })

    it('refreshes the chapter list when the coach comes back to the browser tab', async () => {
      await getWrapper('/groups/home')
      const visibilityState = vi.spyOn(document, 'visibilityState', 'get')

      for (const state of ['hidden', 'visible'] as const) {
        visibilityState.mockReturnValue(state)
        document.dispatchEvent(new Event('visibilitychange'))
        await flushPromises()
      }

      expect(refreshNTHSGroups).toHaveBeenCalledTimes(2)
    })

    it('moves a coach removed from the chapter off Chapter HQ on the next tab change', async () => {
      const wrapper = await getWrapper('/groups/home')
      refreshNTHSGroups.mockImplementation(removeCoachFromChapter)

      await wrapper.vm.$router.push('/groups/manage')
      await flushPromises()

      expect(fetchNthsData).toHaveBeenCalled()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/dashboard')
    })

    it('leaves the route alone when the view unmounts before the refresh lands', async () => {
      let finishRefresh: () => void = () => undefined
      refreshNTHSGroups.mockImplementation(
        () =>
          new Promise((resolve) => {
            finishRefresh = () => resolve(removeCoachFromChapter())
          })
      )
      const wrapper = await getWrapper('/groups/home')
      const replace = vi.spyOn(wrapper.vm.$router, 'replace')

      wrapper.unmount()
      finishRefresh()
      await flushPromises()

      expect(replace).not.toHaveBeenCalled()
    })

    it('logs a failed refresh and stays on the page', async () => {
      const noticeError = vi
        .spyOn(LoggerService, 'noticeError')
        .mockImplementation(() => undefined)
      refreshNTHSGroups.mockRejectedValue(new Error('network'))

      const wrapper = await getWrapper('/groups/home')

      expect(noticeError).toHaveBeenCalled()
      expect(wrapper.vm.$router.currentRoute.value.path).toBe('/groups/home')
    })

    it('shows the renewal banner only with the page content', async () => {
      const shown = await getWrapper('/groups/home', 'admin', {
        renewalPrompt: 'confirm-reminder',
      })
      expect(shown.find('[data-testid="renewal-banner"]').exists()).toBe(true)

      const gated = await getWrapper('/groups/home', 'admin', {
        renewalPrompt: 'confirm-reminder',
        occupation: [],
      })
      expect(gated.find('[data-testid="renewal-banner"]').exists()).toBe(false)
    })
  })
})
