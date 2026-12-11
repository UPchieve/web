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
  inviteCode: 'TEAM123' as string | undefined,
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({
    params: { inviteCode: route.inviteCode },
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
    joinStudentToNTHSGroup: vi.fn(),
  },
}))

const mockedNetworkService = vi.mocked(NetworkService)

const mountView = (
  user: Record<string, unknown> = {},
  userOnServer: Record<string, unknown> = {},
  membershipError?: Error
) => {
  const refreshGroups = vi
    .spyOn(useNthsStore(), 'refreshNTHSGroups')
    .mockResolvedValue([])
  if (membershipError) refreshGroups.mockRejectedValueOnce(membershipError)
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
        GradeLevelSelect: true,
      },
    },
  })
}

describe('JoinNTHSGroupView', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    route.inviteCode = 'TEAM123'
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

  it('shows the joined screen and requires agreement before continuing', async () => {
    mockedNetworkService.joinVolunteerToNTHSGroup.mockResolvedValue({
      groups: [{ groupInfo: { id: 'g1' } }],
    } as any)
    const wrapper = mountView({ id: 'user-1' })
    await flushPromises()

    expect(useNthsStore().NTHSGroups).toEqual([{ groupInfo: { id: 'g1' } }])
    expect(wrapper.text()).toContain("You've joined Test Chapter")
    const buttons = wrapper.findAll('button')
    const hq = buttons.find(
      (button) => button.text() === 'Continue to NTHS HQ'
    )!
    const dashboard = buttons.find(
      (button) => button.text() === 'Continue to your dashboard'
    )!
    expect(hq.attributes('disabled')).toBeDefined()
    expect(dashboard.attributes('disabled')).toBeDefined()
    await wrapper.find('input[type="checkbox"]').setValue(true)
    expect(hq.attributes('disabled')).toBeUndefined()
    expect(dashboard.attributes('disabled')).toBeUndefined()
    await hq.trigger('click')
    expect(push).toHaveBeenCalledWith('/groups')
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

  it('sends an existing student to log in', async () => {
    mockedNetworkService.joinVolunteerToNTHSGroup.mockResolvedValue({
      isExistingVolunteer: false,
      isExistingStudent: true,
    } as any)
    mountView()
    await flushPromises()
    expect(String(push.mock.calls[0][0])).toContain('/login?')
  })

  it('opens the transition for an automatic student join', async () => {
    route.query = { email: 'student@example.com' }
    mountView({
      id: 'student-1',
      email: 'student@example.com',
      userType: 'student',
      gradeLevel: '10th',
      proxyEmail: 'personal@example.com',
    })
    await flushPromises()
    expect(push).toHaveBeenCalledWith({
      path: '/nths/coach-transition',
      query: { inviteCode: 'TEAM123' },
    })
    expect(mockedNetworkService.joinStudentToNTHSGroup).not.toHaveBeenCalled()
  })

  it('restores the entered information after a failed join', async () => {
    route.query = {}
    useNthsStore().pendingStudentInvite = {
      userId: 'student-1',
      inviteCode: 'TEAM123',
      grade: '10th',
      secondaryEmail: 'student@example.org',
      hadDetails: true,
      agreed: true,
      error: 'Please try again.',
    }
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@example.com',
      userType: 'student',
    })
    await flushPromises()
    expect(
      wrapper.findComponent({ name: 'FormErrors' }).props('errors')
    ).toEqual(['Please try again.'])
    expect(
      wrapper.findComponent({ name: 'GradeLevelSelect' }).props('modelValue')
    ).toBe('10th')
    expect(
      wrapper.findComponent({ name: 'FormEmail' }).props('modelValue')
    ).toBe('student@example.org')
    expect(
      (wrapper.find('input[type="checkbox"]').element as HTMLInputElement)
        .checked
    ).toBe(true)
    expect(push).not.toHaveBeenCalled()
  })

  it('does not require a secondary email for a Gmail account', async () => {
    route.query = {}
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@gmail.com',
      userType: 'student',
      gradeLevel: '10th',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('form-email-stub').exists()).toBe(false)
    expect(push).toHaveBeenCalledWith({
      path: '/nths/coach-transition',
      query: { inviteCode: 'TEAM123' },
    })
  })

  it('asks a student only for the information they are missing', async () => {
    route.query = {}
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@school.edu',
      userType: 'student',
      gradeLevel: '10th',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    expect(wrapper.find('grade-level-select-stub').exists()).toBe(false)
    expect(wrapper.find('form-email-stub').attributes('name')).toBe(
      'secondaryEmail'
    )
    expect(mockedNetworkService.joinStudentToNTHSGroup).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain("so you don't miss important NTHS updates")
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(true)
  })

  it('asks for a different secondary email before starting the transition', async () => {
    route.query = {}
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@school.edu',
      userType: 'student',
      gradeLevel: '10th',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    wrapper
      .findComponent({ name: 'FormEmail' })
      .vm.$emit('update:modelValue', ' STUDENT@school.edu ')
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    await flushPromises()
    expect(
      wrapper.findComponent({ name: 'FormErrors' }).props('errors')
    ).toEqual([
      'Please enter a secondary email that is different from your account email.',
    ])
    expect(push).not.toHaveBeenCalled()
  })

  it('requires agreement before joining and carries it to the completion screen', async () => {
    route.query = {}
    const groups = [
      { groupInfo: { id: 'g1', name: 'Test Chapter', inviteCode: 'TEAM123' } },
    ]
    mockedNetworkService.joinStudentToNTHSGroup.mockResolvedValue({
      groups,
    } as any)
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@school.edu',
      userType: 'student',
      gradeLevel: '10th',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    wrapper
      .findComponent({ name: 'FormEmail' })
      .vm.$emit('update:modelValue', 'student@example.org')
    await flushPromises()
    expect(
      wrapper
        .findAll('button')
        .find((b) => b.text() === 'Continue')!
        .attributes('disabled')
    ).toBeDefined()
    await wrapper.find('input[type="checkbox"]').setValue(true)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    await flushPromises()
    expect(useNthsStore().pendingStudentInvite).toMatchObject({
      userId: 'student-1',
      inviteCode: 'TEAM123',
      secondaryEmail: 'student@example.org',
      agreed: true,
    })
    useNthsStore().pendingInviteAgreement = {
      userId: 'student-1',
      inviteCode: 'TEAM123',
    }
    useNthsStore().setNTHSGroups(groups as never)
    wrapper.unmount()
    route.query = { joined: '1' }
    const joined = mountView({
      id: 'student-1',
      email: 'student@example.com',
      userType: 'volunteer',
    })
    await flushPromises()
    expect(joined.text()).toContain("You've joined Test Chapter")
    expect(joined.find('input[type="checkbox"]').exists()).toBe(false)
    expect(
      joined
        .findAll('button')
        .find((b) => b.text() === 'Continue to NTHS HQ')!
        .attributes('disabled')
    ).toBeUndefined()
  })

  it('sends an eligible student to the transition before joining', async () => {
    route.query = {}
    mockedNetworkService.joinStudentToNTHSGroup.mockResolvedValue({
      groups: [{ groupInfo: { id: 'g1' } }],
    } as any)
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@example.com',
      userType: 'student',
      gradeLevel: '10th',
      proxyEmail: 'personal@example.com',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Continue')!
      .trigger('click')
    await flushPromises()
    expect(mockedNetworkService.joinStudentToNTHSGroup).not.toHaveBeenCalled()
    expect(push).toHaveBeenCalledWith({
      path: '/nths/coach-transition',
      query: { inviteCode: 'TEAM123' },
    })
  })

  it('shows the join form for an open chapter', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('[data-testid="chapter-closed"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="button-submit"]').exists()).toBe(true)
  })

  it('offers a retry when membership lookup fails', async () => {
    route.query = {}
    const wrapper = mountView(
      { id: 'vol-1', email: 'coach@example.com', userType: 'volunteer' },
      {},
      new Error('network failure')
    )
    await flushPromises()
    expect(wrapper.text()).toContain("We couldn't load your chapter")
    expect(wrapper.find('loader-stub').exists()).toBe(false)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Try again')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Join Test Chapter')
    expect(useNthsStore().refreshNTHSGroups).toHaveBeenCalledTimes(2)
  })

  it('shows the code and email fields when there is no invite code', async () => {
    route.inviteCode = undefined
    route.query = {}
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('form-input-stub').exists()).toBe(true)
    expect(wrapper.find('form-email-stub').exists()).toBe(true)
    expect(mockedNetworkService.getNTHSGroupByCode).not.toHaveBeenCalled()
  })

  it('loads the chapter name before asking a signed-in student for details', async () => {
    route.inviteCode = undefined
    route.query = {}
    const wrapper = mountView({
      id: 'student-1',
      email: 'student@school.edu',
      userType: 'student',
      gradeLevel: '10th',
    })
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Continue')!
      .trigger('click')
    wrapper
      .findComponent({ name: 'FormInput' })
      .vm.$emit('update:modelValue', 'TEAM123')
    await flushPromises()
    await wrapper.find('[data-testid="button-submit"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Join Test Chapter')
    expect(
      wrapper.findComponent({ name: 'FormEmail' }).attributes('name')
    ).toBe('secondaryEmail')
  })

  it('shows the joined screen after signup only for the matching membership', async () => {
    route.query = { joined: '1' }
    useNthsStore().setNTHSGroups([
      { groupInfo: { id: 'g1', name: 'Test Chapter', inviteCode: 'TEAM123' } },
    ] as never)
    const wrapper = mountView({ id: 'user-1', email: 'coach@example.com' })
    await flushPromises()

    expect(wrapper.text()).toContain("You've joined Test Chapter")
    expect(mockedNetworkService.joinVolunteerToNTHSGroup).not.toHaveBeenCalled()
  })

  it('tells existing members they already belong to a chapter', async () => {
    useNthsStore().setNTHSGroups([
      { groupInfo: { id: 'g1', name: 'Existing Chapter' } },
    ] as never)
    const wrapper = mountView({ id: 'user-1', email: 'coach@example.com' })
    await flushPromises()

    expect(wrapper.text()).toContain("You're already part of Existing Chapter")
    expect(wrapper.find('a[href="mailto:nths@upchieve.org"]').exists()).toBe(
      true
    )
    expect(mockedNetworkService.joinVolunteerToNTHSGroup).not.toHaveBeenCalled()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Go to chapter HQ')!
      .trigger('click')
    expect(push).toHaveBeenCalledWith('/groups')
  })

  it('shows the closed chapter instead of claiming signup joined it', async () => {
    route.query = { joined: '1' }
    mockedNetworkService.getNTHSGroupByCode.mockResolvedValue({
      NTHSGroup: { name: 'Test Chapter', closedAt: '2026-01-01' },
    } as never)
    const wrapper = mountView({ id: 'user-1', email: 'coach@example.com' })
    await flushPromises()

    expect(wrapper.text()).toContain("Test Chapter isn't accepting new members")
    expect(wrapper.text()).not.toContain("You've joined")
  })

  it('joins directly when a signed-in volunteer confirms their account', async () => {
    route.query = {}
    const wrapper = mountView({ id: 'user-1', email: 'coach@example.com' })
    await flushPromises()

    const button = wrapper
      .findAll('button')
      .find((item) => item.text() === 'Continue')
    await button!.trigger('click')
    await flushPromises()

    expect(mockedNetworkService.joinVolunteerToNTHSGroup).toHaveBeenCalledWith({
      email: 'coach@example.com',
      inviteCode: 'TEAM123',
    })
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
