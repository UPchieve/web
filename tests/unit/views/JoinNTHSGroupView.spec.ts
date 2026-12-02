import JoinNTHSGroupView from '@/views/JoinNTHSGroupView.vue'
import NetworkService from '@/services/NetworkService'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

const push = vi.fn()
const route = vi.hoisted(() => ({
  query: {} as Record<string, string>,
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({
    params: { inviteCode: 'TEAM123' },
    query: route.query,
  }),
  useRouter: () => ({ push, replace: vi.fn(), go: vi.fn() }),
}))

vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  default: {
    authStatus: vi.fn(),
    getNTHSGroupByCode: vi.fn(),
    joinVolunteerToNTHSGroup: vi.fn(),
  },
}))

const mockedNetworkService = vi.mocked(NetworkService)

const mountView = (
  user: Record<string, unknown> = {},
  userOnServer: Record<string, unknown> = {}
) => {
  vi.spyOn(useNthsStore(), 'fetchNthsData').mockResolvedValue([])
  const userStore = useUserStore()
  userStore.setUser(user)
  vi.spyOn(userStore, 'fetchUser').mockImplementation(async () => {
    userStore.setUser(userOnServer)
  })
  return mount(JoinNTHSGroupView, {
    global: {
      stubs: {
        FormPageTemplate: {
          render() {
            return h('div', this.$slots.default?.())
          },
        },
        RouterLink: {
          props: ['to'],
          render() {
            return h('a', { href: this.to }, this.$slots.default?.())
          },
        },
        Loader: true,
        FormErrors: true,
        FormInput: true,
        FormEmail: true,
      },
    },
  })
}

describe('JoinNTHSGroupView', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    route.query = { email: 'friend@example.com', referral: 'PERSON123' }
    mockedNetworkService.authStatus.mockResolvedValue({
      authenticated: false,
    } as any)
    mockedNetworkService.getNTHSGroupByCode.mockResolvedValue({
      NTHSGroup: { name: 'Test Chapter' },
    } as any)
    mockedNetworkService.joinVolunteerToNTHSGroup.mockResolvedValue({
      isExistingVolunteer: false,
    } as any)
  })

  it('preserves the inviter referral code when sending a new member to sign up', async () => {
    mountView()
    await flushPromises()

    expect(push).toHaveBeenCalledWith({
      name: 'SignupView',
      params: { userType: 'volunteer', step: 'account' },
      query: {
        email: 'friend@example.com',
        inviteCode: 'TEAM123',
        referral: 'PERSON123',
      },
    })
  })

  it('sends a coach who joined an existing chapter to the dashboard with the chapter stored', async () => {
    mockedNetworkService.joinVolunteerToNTHSGroup.mockResolvedValue({
      groups: [{ groupInfo: { id: 'g1' } }],
    } as any)
    mountView({ id: 'user-1' })
    await flushPromises()

    expect(useNthsStore().NTHSGroups).toEqual([{ groupInfo: { id: 'g1' } }])
    expect(push).toHaveBeenCalledWith('/dashboard?inviteCode=TEAM123')
  })

  it('sends an existing volunteer to log in to finish joining', async () => {
    mockedNetworkService.joinVolunteerToNTHSGroup.mockResolvedValue({
      isExistingVolunteer: true,
    } as any)
    mountView()
    await flushPromises()

    expect(push).toHaveBeenCalledTimes(1)
    const url = new URL(String(push.mock.calls[0][0]), 'http://localhost')
    expect(url.pathname).toBe('/login')
    const redirect = new URL(
      url.searchParams.get('redirect')!,
      'http://localhost'
    )
    expect(redirect.pathname).toBe('/join-team/TEAM123')
    expect(redirect.searchParams.get('email')).toBe('friend@example.com')
  })

  it('shows the join form for an open chapter', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="chapter-closed"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="button-submit"]').exists()).toBe(true)
  })

  describe('former member', () => {
    beforeEach(() => {
      mockedNetworkService.joinVolunteerToNTHSGroup.mockRejectedValue(
        networkErrorFromServer(403, {
          err: 'server text',
          code: 'NTHS_FORMER_MEMBER',
        })
      )
    })

    it('shows the cannot-rejoin screen instead of the join form', async () => {
      const wrapper = mountView({ id: 'user-1' })
      await flushPromises()

      expect(
        wrapper.find('[data-testid="chapter-former-member"]').exists()
      ).toBe(true)
      expect(wrapper.find('[data-testid="button-submit"]').exists()).toBe(false)

      await wrapper
        .find('[data-testid="button-go-to-dashboard"]')
        .trigger('click')
      expect(push).toHaveBeenCalledWith('/dashboard')
    })

    it('shows the code form when the visitor says it is not their team', async () => {
      const wrapper = mountView({ id: 'user-1' })
      await flushPromises()

      await wrapper.find('[data-testid="link-not-your-team"]').trigger('click')

      expect(
        wrapper.find('[data-testid="chapter-former-member"]').exists()
      ).toBe(false)
      expect(wrapper.findComponent({ name: 'FormInput' }).exists()).toBe(true)
    })

    it('shows other join refusals as an error on the join form', async () => {
      mockedNetworkService.joinVolunteerToNTHSGroup.mockRejectedValue(
        networkErrorFromServer(422, { err: 'Invalid invite code' })
      )
      const wrapper = mountView({ id: 'user-1' })
      await flushPromises()

      expect(
        wrapper.find('[data-testid="chapter-former-member"]').exists()
      ).toBe(false)
      expect(
        wrapper.findComponent({ name: 'FormErrors' }).props('errors')
      ).toEqual(['Invalid invite code'])
    })
  })

  it.each([
    [
      'a 500 with server text',
      networkErrorFromServer(500, { err: 'db exploded' }),
    ],
    ['no response', networkFailure()],
    ['a non-network error', new Error('boom')],
  ])(
    'shows the generic error when the join fails with %s',
    async (_, failure) => {
      mockedNetworkService.joinVolunteerToNTHSGroup.mockRejectedValue(failure)
      const wrapper = mountView({ id: 'user-1' })
      await flushPromises()

      expect(
        wrapper.find('[data-testid="chapter-former-member"]').exists()
      ).toBe(false)
      expect(
        wrapper.findComponent({ name: 'FormErrors' }).props('errors')
      ).toEqual([
        'Something went wrong. Please refresh the page and try again.',
      ])
    }
  )

  describe('invite code lookup fails', () => {
    beforeEach(() => {
      route.query = {}
    })

    it.each([
      [
        'a 404 with err',
        networkErrorFromServer(404, { err: 'Chapter not found' }),
        'Chapter not found',
      ],
      [
        'a 4xx with clientMessage and err',
        networkErrorFromServer(400, {
          clientMessage: 'This invite code is not valid',
          err: 'internal detail',
        }),
        'This invite code is not valid',
      ],
      [
        'a 500 with err',
        networkErrorFromServer(500, { err: 'db exploded' }),
        'Something went wrong. Please refresh the page and try again.',
      ],
      [
        'no response',
        networkFailure(),
        'Something went wrong. Please refresh the page and try again.',
      ],
    ])('shows the right message for %s', async (_, failure, shown) => {
      mockedNetworkService.getNTHSGroupByCode.mockRejectedValue(failure)
      const wrapper = mountView()
      await flushPromises()

      expect(
        wrapper.findComponent({ name: 'FormErrors' }).props('errors')
      ).toEqual([shown])
    })
  })

  describe('closed chapter', () => {
    beforeEach(() => {
      mockedNetworkService.getNTHSGroupByCode.mockResolvedValue({
        NTHSGroup: {
          name: 'Test Chapter',
          closedAt: '2026-06-15T12:00:00.000Z',
        },
      } as any)
    })

    it('says the chapter closed instead of showing the join form', async () => {
      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.text()).toContain(
        "Test Chapter isn't accepting new members"
      )
      expect(wrapper.find('[data-testid="button-submit"]').exists()).toBe(false)
      expect(
        mockedNetworkService.joinVolunteerToNTHSGroup
      ).not.toHaveBeenCalled()
    })

    it.each([
      [
        'a signed-in visitor',
        { id: 'user-1' },
        'button-go-to-dashboard',
        '/dashboard',
      ],
      [
        'a signed-out visitor, keeping the inviter referral code,',
        {},
        'button-sign-up',
        { path: '/sign-up/volunteer', query: { referral: 'PERSON123' } },
      ],
    ])('sends %s to the right page', async (_, user, testid, path) => {
      const wrapper = mountView(user)
      await flushPromises()

      await wrapper.find(`[data-testid="${testid}"]`).trigger('click')

      expect(push).toHaveBeenCalledWith(path)
    })

    it('gives a signed-out visitor a log in link back to the invite', async () => {
      const wrapper = mountView()
      await flushPromises()

      const link = wrapper.find('[data-testid="link-log-in"]')
      expect(link.text()).toBe('Log in')
      const redirect = new URL(
        link.attributes('href') as string,
        'http://localhost'
      ).searchParams.get('redirect')
      expect(redirect).toBe(
        '/join-team/TEAM123?inviteCode=TEAM123&referral=PERSON123'
      )
    })

    it('offers the dashboard to a signed-in coach who opened the link directly', async () => {
      mockedNetworkService.authStatus.mockResolvedValue({
        authenticated: true,
      } as any)
      const wrapper = mountView(
        {},
        { id: 'user-1', email: 'coach@example.com' }
      )
      await flushPromises()

      expect(
        wrapper.find('[data-testid="button-go-to-dashboard"]').exists()
      ).toBe(true)
      expect(wrapper.find('[data-testid="button-sign-up"]').exists()).toBe(
        false
      )
    })

    it('shows the code form when the visitor says it is not their team', async () => {
      const wrapper = mountView()
      await flushPromises()

      await wrapper.find('[data-testid="link-not-your-team"]').trigger('click')

      expect(wrapper.find('[data-testid="chapter-closed"]').exists()).toBe(
        false
      )
      expect(wrapper.findComponent({ name: 'FormInput' }).exists()).toBe(true)
    })
  })
})
