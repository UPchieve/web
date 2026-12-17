import type { AffiliationStatus, Role } from '@/services/NTHSGroupService'
import vuetify from '@/plugins/vuetify'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import { provideChapterImpact } from '@/composables/useChapterImpact'
import NTHSHomeView from '@/views/NTHS/Tabs/NTHSHomeView.vue'
import NetworkService from '@/services/NetworkService'
import {
  enableAutoUnmount,
  flushPromises,
  mount,
  RouterLinkStub,
} from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, KeepAlive, ref } from 'vue'
import { impact, member, nthsGroup, rosterResponse } from '../../fixtures/nths'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn() }),
}))

const getNTHSChapterImpact = vi.fn()
const getNTHSChapterRoster = vi.fn()
const getNTHSHomeContent = vi.fn()
vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  getNTHSHomeContent: (groupId: string) => getNTHSHomeContent(groupId),
  getNTHSChapterImpact: (groupId: string) => getNTHSChapterImpact(groupId),
  getNTHSChapterRoster: (groupId: string) => getNTHSChapterRoster(groupId),
}))

const NOW = new Date('2026-10-15T00:00:00.000Z')

const IMPACT = impact({
  schoolYearToDate: {
    studentsHelped: 2,
    sessionsCompleted: 4,
    hoursTutored: 3,
    membersTutoring: 2,
  },
  allTime: { studentsHelped: 2, sessionsCompleted: 6, hoursTutored: 4.5 },
})

function storeFor(
  roleName: Role,
  userId: string,
  schoolAffiliationStatus: AffiliationStatus | null
) {
  const nths = useNthsStore()
  nths.NTHSGroups = [
    nthsGroup({
      groupInfo: {
        id: 'group-123',
        name: 'Test Chapter',
        inviteCode: 'ABC123',
      },
      memberInfo: { roleName },
      schoolAffiliationStatus,
    }),
  ]
  useUserStore().setUser({ id: userId, referralCode: 'PERSON123' })
}

// Chapter HQ's header loads the impact and Home reads it.
const HomeUnderHeader = defineComponent({
  setup() {
    void provideChapterImpact().load('group-123')
    return () => h(NTHSHomeView)
  },
})

enableAutoUnmount(afterEach)

async function getWrapper(
  roleName: Role = 'admin',
  userId = 'user-1',
  schoolAffiliationStatus: AffiliationStatus | null = null
) {
  storeFor(roleName, userId, schoolAffiliationStatus)
  const wrapper = mount(HomeUnderHeader, {
    global: {
      plugins: [vuetify],
      stubs: { RouterLink: RouterLinkStub, transition: false },
    },
    attachTo: 'body',
  })
  await flushPromises()
  return wrapper
}

const RIGHT_NOW = '[data-testid="right-now"]'

const EVERYONE = {
  title: 'Everyone',
  body: '',
  link: 'https://x.org',
  forMembers: true,
}
const HOME_CONTENT = {
  tips: ['Tip of the day'],
  links: [
    { title: 'Staff', body: '', link: '/groups/resources', forMembers: false },
    EVERYONE,
  ],
}
const TIP = '[data-testid="tip"]'
const LINKS = '[data-testid="resource-links"]'

beforeEach(() => {
  vi.setSystemTime(NOW)
  vi.spyOn(NetworkService, 'getNTHSChecklist').mockResolvedValue({
    checklist: {
      sections: [
        {
          id: 1,
          title: 'Setup',
          order: 1,
          items: [
            {
              key: 'name',
              title: 'Name chapter',
              order: 1,
              resources: [],
              checkable: true,
              skippable: false,
              status: 'incomplete',
            },
          ],
        },
      ],
    },
  })
  getNTHSHomeContent.mockReset()
  getNTHSHomeContent.mockResolvedValue(HOME_CONTENT)
  getNTHSChapterImpact.mockReset()
  getNTHSChapterImpact.mockResolvedValue({ impact: IMPACT })
  getNTHSChapterRoster.mockReset()
  getNTHSChapterRoster.mockResolvedValue(
    rosterResponse([member({ userId: 'user-1' })])
  )
})

afterEach(() => {
  vi.useRealTimers()
})

describe('NTHSHomeView', () => {
  it('keeps the same all-year suggestion after a chapter tab change', async () => {
    localStorage.removeItem('nths-all-year-suggestion:group-123')
    vi.mocked(NetworkService.getNTHSChecklist).mockResolvedValue({
      checklist: {
        sections: [
          {
            id: 1,
            title: 'Setup',
            order: 1,
            items: [
              {
                key: 'done',
                title: 'Done',
                order: 1,
                resources: [],
                checkable: true,
                skippable: false,
                status: 'complete',
              },
            ],
          },
          {
            id: 2,
            title: 'All year',
            order: 2,
            items: [
              {
                key: 'first',
                title: 'First tip',
                order: 1,
                resources: [],
                checkable: false,
                skippable: false,
                status: 'incomplete',
              },
              {
                key: 'second',
                title: 'Second tip',
                order: 2,
                resources: [],
                checkable: false,
                skippable: false,
                status: 'incomplete',
              },
            ],
          },
        ],
      },
    })
    storeFor('admin', 'user-1', null)
    useNthsStore().NTHSGroups[0].groupInfo.createdAt = '2026-07-01T00:00:00Z'
    const showHome = ref(true)
    const host = defineComponent({
      setup() {
        void provideChapterImpact().load('group-123')
        return () =>
          h(KeepAlive, null, {
            default: () => (showHome.value ? h(NTHSHomeView) : null),
          })
      },
    })
    const wrapper = mount(host, {
      global: {
        plugins: [vuetify],
        stubs: { RouterLink: RouterLinkStub, transition: false },
      },
      attachTo: 'body',
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="right-now-line"]').text()).toBe(
      'First tip'
    )
    showHome.value = false
    await flushPromises()
    showHome.value = true
    await flushPromises()
    expect(wrapper.get('[data-testid="right-now-line"]').text()).toBe(
      'First tip'
    )
    expect(NetworkService.getNTHSChecklist).toHaveBeenCalledTimes(2)
    localStorage.removeItem('nths-all-year-suggestion:group-123')
  })

  it('keeps the task visible while refreshing after returning to HQ', async () => {
    storeFor('admin', 'user-1', null)
    const showHome = ref(true)
    const host = defineComponent({
      setup() {
        void provideChapterImpact().load('group-123')
        return () =>
          h(KeepAlive, null, {
            default: () => (showHome.value ? h(NTHSHomeView) : null),
          })
      },
    })
    const wrapper = mount(host, {
      global: {
        plugins: [vuetify],
        stubs: { RouterLink: RouterLinkStub, transition: false },
      },
      attachTo: 'body',
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="right-now-line"]').text()).toBe(
      'Name chapter'
    )
    showHome.value = false
    await flushPromises()
    vi.mocked(NetworkService.getNTHSChecklist).mockReturnValue(
      new Promise(() => {})
    )
    getNTHSChapterRoster.mockReturnValue(new Promise(() => {}))
    showHome.value = true
    await flushPromises()
    expect(wrapper.get('[data-testid="right-now-line"]').text()).toBe(
      'Name chapter'
    )
    expect(wrapper.find('[data-testid="right-now-loading"]').exists()).toBe(
      false
    )
  })

  it.each<Role>(['admin', 'member'])(
    'shows a chapter %s the impact numbers the endpoint returned',
    async (roleName) => {
      const wrapper = await getWrapper(roleName)

      expect(getNTHSChapterImpact).toHaveBeenCalledTimes(1)
      expect(wrapper.find('[data-testid="impact-students"]').text()).toBe('2')
      expect(wrapper.find('[data-testid="impact-sessions"]').text()).toBe('4')
    }
  )

  it.each<Role>(['admin', 'member'])(
    'shows a chapter %s the top members board built from the roster',
    async (roleName) => {
      const wrapper = await getWrapper(roleName)

      expect(wrapper.findAll('[data-testid="top-members-row"]')).toHaveLength(1)
    }
  )

  it.each([
    { roleName: 'admin' as const, goals: true, contribution: false },
    { roleName: 'member' as const, goals: false, contribution: true },
  ])(
    'shows a $roleName the goals card: $goals and contribution card: $contribution',
    async ({ roleName, goals, contribution }) => {
      const wrapper = await getWrapper(roleName)

      expect(wrapper.find('[data-testid="good-standing"]').exists()).toBe(goals)
      expect(wrapper.find('[data-testid="contribution"]').exists()).toBe(
        contribution
      )
    }
  )

  it('keeps the rest of the page when the numbers fail to load', async () => {
    getNTHSChapterImpact.mockRejectedValue(new Error('boom'))
    const wrapper = await getWrapper()

    expect(wrapper.find('[data-testid="impact-error"]').exists()).toBe(true)
  })

  it('keeps the tip and resources for an admin when the numbers fail to load', async () => {
    getNTHSChapterImpact.mockRejectedValue(new Error('boom'))
    const wrapper = await getWrapper('admin')

    expect(wrapper.find(TIP).exists()).toBe(true)
    expect(wrapper.find(LINKS).exists()).toBe(true)
  })

  it.each([
    { roleName: 'admin' as const, shown: true },
    { roleName: 'member' as const, shown: false },
  ])(
    'shows the Right now card to $roleName: $shown',
    async ({ roleName, shown }) => {
      const wrapper = await getWrapper(roleName)

      expect(wrapper.find(RIGHT_NOW).exists()).toBe(shown)
    }
  )

  it('shows a placeholder while the checklist loads', async () => {
    vi.mocked(NetworkService.getNTHSChecklist).mockReturnValue(
      new Promise(() => {})
    )
    const wrapper = await getWrapper()
    expect(wrapper.find('[data-testid="right-now-loading"]').exists()).toBe(
      true
    )
  })

  it('hides the card when all tasks are complete', async () => {
    vi.mocked(NetworkService.getNTHSChecklist).mockResolvedValue({
      checklist: { sections: [] },
    })
    const wrapper = await getWrapper()
    expect(wrapper.find(RIGHT_NOW).exists()).toBe(false)
  })

  it('rotates all-year tasks for new chapters each time HQ opens', async () => {
    localStorage.removeItem('nths-all-year-suggestion:group-123')
    vi.mocked(NetworkService.getNTHSChecklist).mockResolvedValue({
      checklist: {
        sections: [
          {
            id: 1,
            title: 'Setup',
            order: 1,
            items: [
              {
                key: 'done',
                title: 'Done',
                order: 1,
                resources: [],
                checkable: true,
                skippable: false,
                status: 'complete',
              },
            ],
          },
          {
            id: 2,
            title: 'All year',
            order: 2,
            items: [
              {
                key: 'first',
                title: 'First tip',
                order: 1,
                resources: [],
                checkable: false,
                skippable: false,
                status: 'incomplete',
              },
              {
                key: 'second',
                title: 'Second tip',
                order: 2,
                resources: [],
                checkable: false,
                skippable: false,
                status: 'incomplete',
              },
            ],
          },
        ],
      },
    })
    const first = await getWrapper()
    useNthsStore().NTHSGroups[0].groupInfo.createdAt = '2026-07-01T00:00:00Z'
    await flushPromises()
    expect(first.get('[data-testid="right-now-line"]').text()).toBe('First tip')
    first.unmount()
    const second = await getWrapper()
    useNthsStore().NTHSGroups[0].groupInfo.createdAt = '2026-07-01T00:00:00Z'
    await flushPromises()
    expect(second.get('[data-testid="right-now-line"]').text()).toBe(
      'Second tip'
    )
    localStorage.removeItem('nths-all-year-suggestion:group-123')
  })

  it('does not show all-year suggestions to returning chapters', async () => {
    vi.mocked(NetworkService.getNTHSChecklist).mockResolvedValue({
      checklist: {
        sections: [
          {
            id: 1,
            title: 'Setup',
            order: 1,
            items: [
              {
                key: 'done',
                title: 'Done',
                order: 1,
                resources: [],
                checkable: true,
                skippable: false,
                status: 'complete',
              },
            ],
          },
          {
            id: 2,
            title: 'All year',
            order: 2,
            items: [
              {
                key: 'year',
                title: 'All year',
                order: 1,
                resources: [],
                checkable: false,
                skippable: false,
                status: 'incomplete',
              },
            ],
          },
        ],
      },
    })
    const wrapper = await getWrapper()
    useNthsStore().NTHSGroups[0].groupInfo.createdAt = '2026-06-30T23:59:59Z'
    await flushPromises()
    expect(wrapper.find(RIGHT_NOW).exists()).toBe(false)
  })

  it('shows an error when the checklist fails', async () => {
    vi.mocked(NetworkService.getNTHSChecklist).mockRejectedValue(
      new Error('boom')
    )
    const wrapper = await getWrapper()
    expect(wrapper.find('[data-testid="right-now-error"]').exists()).toBe(true)
  })

  it.each<Role>(['admin', 'member'])(
    'shows a %s one roster message when the roster fails to load',
    async (roleName) => {
      getNTHSChapterRoster.mockRejectedValue(new Error('boom'))
      const wrapper = await getWrapper(roleName)

      expect(wrapper.findAll('[data-testid="roster-error"]')).toHaveLength(1)
      expect(
        wrapper
          .find(
            '[data-testid="members-table-error"], [data-testid="top-members"]'
          )
          .exists()
      ).toBe(false)
    }
  )

  it.each<Role>(['admin', 'member'])(
    'shows a chapter %s the current members table',
    async (roleName) => {
      getNTHSChapterRoster.mockResolvedValue(
        rosterResponse([
          member({ userId: 'user-1' }),
          member({ userId: 'user-2' }),
          member({ userId: 'user-3', accountClosed: true }),
        ])
      )
      const wrapper = await getWrapper(roleName)

      expect(wrapper.findAll('[data-testid="members-table-row"]')).toHaveLength(
        2
      )
    }
  )

  it('shows an admin the tip', async () => {
    const wrapper = await getWrapper('admin')

    expect(wrapper.find(TIP).exists()).toBe(true)
  })

  it.each<Role>(['admin', 'member'])(
    'keeps Home and hides both cards when the content fails for a %s',
    async (roleName) => {
      getNTHSHomeContent.mockRejectedValue(new Error('boom'))
      const wrapper = await getWrapper(roleName)

      expect(wrapper.find('[data-testid="members-table"]').exists()).toBe(true)
      expect(wrapper.find(TIP).exists()).toBe(false)
      expect(wrapper.find(LINKS).exists()).toBe(false)
    }
  )
})
