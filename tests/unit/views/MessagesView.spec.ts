import MessagesView from '@/views/MessagesView.vue'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import type { PastStudentPublic } from '@upchieve/api-contracts/volunteers'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useAppStore } from '@/stores/app'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

const router = vi.hoisted(() => ({
  route: { query: {} as Record<string, unknown> },
  push: vi.fn(),
  replace: vi.fn(),
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => router.route,
  useRouter: () => ({ push: router.push, replace: router.replace }),
}))

vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/NetworkService')>()),
  default: {
    getPastStudents: vi.fn(),
  },
}))

vi.mock('@/services/LoggerService', () => ({
  default: {
    noticeError: vi.fn(),
  },
}))

const mockedNetworkService = vi.mocked(NetworkService)
const mockedLoggerService = vi.mocked(LoggerService)

function pastStudent(
  overrides: Partial<PastStudentPublic> = {}
): PastStudentPublic {
  return {
    studentId: 'student-1',
    firstName: 'Jordan',
    sessionId: 'session-1',
    subjectName: 'precalculus',
    subjectDisplayName: 'Precalculus',
    createdAt: '2026-09-17T17:45:00',
    timeTutored: 90 * 60 * 1000,
    canDirectMessage: true,
    ...overrides,
  }
}

function mountView({
  unreadDirectMessageSenderIds = [] as string[],
  isDirectMessagesEnabled = true,
  banType = null as string | null,
} = {}) {
  useDirectMessagesStore().setUnreadDirectMessageSenderIds(
    unreadDirectMessageSenderIds
  )
  useFeatureFlagsStore().toggleFlags[POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES] =
    isDirectMessagesEnabled
  useUserStore().setUser({ banType })
  return mount(MessagesView, {
    global: {
      stubs: {
        Loader: true,
        DirectMessagePanel: true,
        UnreadFilterChip: true,
        SortDropdown: true,
        RouterLink: RouterLinkStub,
      },
    },
  })
}

function students(count: number): PastStudentPublic[] {
  return Array.from({ length: count }, (_, i) =>
    pastStudent({
      studentId: `student-${i + 1}`,
      firstName: `Student ${i + 1}`,
    })
  )
}

function cardNames(wrapper: ReturnType<typeof mountView>) {
  return wrapper
    .findAll('[data-testid="person-card-name"]')
    .map((name) => name.text())
}

describe('MessagesView', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    router.route = reactive({ query: {} })
    router.push.mockImplementation(({ query }) => {
      router.route.query = query
      return Promise.resolve()
    })
    router.replace.mockImplementation(({ query }) => {
      router.route.query = query
      return Promise.resolve()
    })
  })

  it('shows the loader, not the empty state, while students load', () => {
    mockedNetworkService.getPastStudents.mockReturnValue(new Promise(() => {}))
    const wrapper = mountView()

    expect(wrapper.find('.students-loader').exists()).toBe(true)
    expect(wrapper.find('.students__no-students').exists()).toBe(false)
  })

  it("renders a card per student with their last session's details", async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [
        pastStudent(),
        pastStudent({
          studentId: 'student-2',
          firstName: 'Sam',
          subjectDisplayName: 'Biology',
          createdAt: '2026-07-21T15:15:00',
          timeTutored: 15 * 60 * 1000,
        }),
      ],
    })
    const wrapper = mountView()
    await flushPromises()

    expect(cardNames(wrapper)).toEqual(['Jordan', 'Sam'])
    const firstCardDetails = wrapper
      .findAll('.student-card')[0]
      .findAll('[data-testid="person-card-detail"]')
      .map((detail) => detail.text())
    expect(firstCardDetails).toEqual([
      'Precalculus',
      'Sep 17, 2026',
      '1 hr 30 min',
    ])
  })

  it("opens the student's conversation when Message is clicked", async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [pastStudent()],
    })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'DirectMessagePanel' }).exists()).toBe(
      false
    )
    const messageButton = wrapper.find('[data-testid="message-button"]')
    expect(messageButton.attributes('aria-label')).toBe('Message Jordan')
    await messageButton.trigger('click')

    const panel = wrapper.findComponent({ name: 'DirectMessagePanel' })
    expect(panel.props()).toEqual({
      partnerId: 'student-1',
      partnerName: 'Jordan',
      partnerType: 'student',
    })

    panel.vm.$emit('close')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'DirectMessagePanel' }).exists()).toBe(
      false
    )
  })

  it('shows the empty state when the volunteer has no past students', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({ pastStudents: [] })
    const wrapper = mountView()
    await flushPromises()

    expect(cardNames(wrapper)).toEqual([])
    expect(wrapper.find('.students__no-students').text()).toContain(
      "You haven't had any students yet!"
    )
  })

  it('shows an error and logs it when loading fails', async () => {
    const error = new Error('Network error')
    mockedNetworkService.getPastStudents.mockRejectedValue(error)
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.info').text()).toBe(
      'We were unable to load your students. Please try again later.'
    )
    expect(wrapper.find('.students-loader').exists()).toBe(false)
    expect(mockedLoggerService.noticeError).toHaveBeenCalledWith(error)
  })

  it('shows 10 students per page and steps through pages', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: students(12),
    })
    const wrapper = mountView()
    await flushPromises()

    expect(cardNames(wrapper)).toEqual(
      Array.from({ length: 10 }, (_, i) => `Student ${i + 1}`)
    )

    router.route.query = { page: '2' }
    await flushPromises()

    expect(cardNames(wrapper)).toEqual(['Student 11', 'Student 12'])
  })

  it('shows 5 students per page on mobile screen', async () => {
    useAppStore().mobileModeChange(false)
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: students(12),
    })
    const wrapper = mountView()
    useAppStore().mobileModeChange(true)
    await flushPromises()

    expect(cardNames(wrapper)).toHaveLength(5)
  })

  it('moves to the last page when the page in the URL is too high', async () => {
    router.route.query = { page: '4' }
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: students(12),
    })
    const wrapper = mountView()
    await flushPromises()

    expect(router.replace).toHaveBeenCalledWith({ query: { page: 2 } })
    expect(cardNames(wrapper)).toEqual(['Student 11', 'Student 12'])
  })

  it('keeps the page in the URL when unread messages load before students', async () => {
    router.route.query = { page: '2' }
    mockedNetworkService.getPastStudents.mockReturnValue(new Promise(() => {}))
    mountView()
    useDirectMessagesStore().setUnreadDirectMessageSenderIds(['student-1'])
    await flushPromises()

    expect(router.replace).not.toHaveBeenCalled()
  })

  it('hides the pagination when there are no students', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({ pastStudents: [] })
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.pagination').exists()).toBe(false)
  })

  it('shows the unread dot only for students who sent unread messages', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: students(2),
    })
    const wrapper = mountView({ unreadDirectMessageSenderIds: ['student-2'] })
    await flushPromises()

    const [firstCard, secondCard] = wrapper.findAll('.student-card')
    expect(firstCard.find('[data-testid="unread-message-dot"]').exists()).toBe(
      false
    )
    expect(
      firstCard.find('[data-testid="message-button"]').attributes('aria-label')
    ).toBe('Message Student 1')
    expect(secondCard.find('[data-testid="unread-message-dot"]').exists()).toBe(
      true
    )
    expect(
      secondCard.find('[data-testid="message-button"]').attributes('aria-label')
    ).toBe('Message Student 2, new message')
  })

  it('hides the message button when direct messages are off for the volunteer', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [
        pastStudent(),
        pastStudent({ studentId: 'student-2', canDirectMessage: false }),
      ],
    })
    const wrapper = mountView({ isDirectMessagesEnabled: false })
    await flushPromises()

    expect(wrapper.findAll('.student-card')).toHaveLength(2)
    expect(wrapper.find('[data-testid="message-button"]').exists()).toBe(false)
    expect(
      wrapper.find('[data-testid="message-button-tooltip"]').exists()
    ).toBe(false)
  })

  it('points the volunteer to the session recap when the student cannot be messaged', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [pastStudent({ canDirectMessage: false })],
    })
    const wrapper = mountView()
    await flushPromises()

    expect(
      wrapper.find('[data-testid="message-button-tooltip"]').exists()
    ).toBe(true)
    const messageButton = wrapper.find('[data-testid="message-button"]')
    expect(messageButton.attributes('aria-label')).toBe(
      "Jordan can't receive direct messages yet. You can message them from your session recap page."
    )
    await messageButton.trigger('click')
    expect(wrapper.findComponent({ name: 'DirectMessagePanel' }).exists()).toBe(
      false
    )
  })

  it('does not let a completely banned volunteer message students', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [pastStudent()],
    })
    const wrapper = mountView({ banType: 'complete' })
    await flushPromises()

    expect(
      wrapper.find('[data-testid="message-button-tooltip"]').exists()
    ).toBe(true)
    const messageButton = wrapper.find('[data-testid="message-button"]')
    expect(messageButton.attributes('disabled')).toBeDefined()
    expect(messageButton.attributes('aria-label')).toBe(
      "You can't send messages right now."
    )
    await messageButton.trigger('click')
    expect(wrapper.findComponent({ name: 'DirectMessagePanel' }).exists()).toBe(
      false
    )
  })

  it('tells the volunteer they cannot message the student when student is shadowbanned', async () => {
    mockedNetworkService.getPastStudents.mockResolvedValue({
      pastStudents: [
        pastStudent({
          canDirectMessage: false,
          directMessageUnavailableReason: 'UNAVAILABLE',
        }),
      ],
    })
    const wrapper = mountView()
    await flushPromises()

    expect(
      wrapper.find('[data-testid="message-button-tooltip"]').exists()
    ).toBe(true)
    const messageButton = wrapper.find('[data-testid="message-button"]')
    expect(messageButton.attributes('disabled')).toBeDefined()
    expect(messageButton.attributes('aria-label')).toBe(
      "You can't message this student right now."
    )
    await messageButton.trigger('click')
    expect(wrapper.findComponent({ name: 'DirectMessagePanel' }).exists()).toBe(
      false
    )
  })

  describe('filters', () => {
    const filterStudents = [
      pastStudent({
        studentId: 'jordan',
        firstName: 'Jordan',
        createdAt: '2026-11-08T15:00:00',
      }),
      pastStudent({
        studentId: 'mateo',
        firstName: 'Mateo',
        createdAt: '2026-11-05T15:00:00',
      }),
      pastStudent({
        studentId: 'maya',
        firstName: 'Maya',
        createdAt: '2026-11-10T15:00:00',
      }),
    ]

    async function mountWithFilterStudents() {
      mockedNetworkService.getPastStudents.mockResolvedValue({
        pastStudents: filterStudents,
      })
      const wrapper = mountView({
        unreadDirectMessageSenderIds: ['maya', 'mateo'],
      })
      await flushPromises()
      return wrapper
    }

    function unreadChip(wrapper: ReturnType<typeof mountView>) {
      return wrapper.findComponent({ name: 'UnreadFilterChip' })
    }

    it('shows the number of students with unread messages on the toggle', async () => {
      const wrapper = await mountWithFilterStudents()

      expect(unreadChip(wrapper).props('count')).toBe(2)
      expect(unreadChip(wrapper).props('value')).toBe(false)
    })

    it('shows only students with unread messages when Unread is toggled on', async () => {
      const wrapper = await mountWithFilterStudents()

      unreadChip(wrapper).vm.$emit('change', { value: true })
      await flushPromises()

      expect(router.push).toHaveBeenCalledWith({
        query: { page: 1, unreadOnly: 'true' },
      })
      expect(unreadChip(wrapper).props('value')).toBe(true)
      expect(cardNames(wrapper)).toEqual(['Maya', 'Mateo'])
    })

    it('shows every student again when Unread is toggled off', async () => {
      router.route.query = { unreadOnly: 'true' }
      const wrapper = await mountWithFilterStudents()
      expect(cardNames(wrapper)).toEqual(['Maya', 'Mateo'])

      unreadChip(wrapper).vm.$emit('change', { value: false })
      await flushPromises()

      expect(router.push).toHaveBeenCalledWith({ query: { page: 1 } })
      expect(cardNames(wrapper)).toEqual(['Maya', 'Jordan', 'Mateo'])
    })

    it('counts unread students within the search', async () => {
      router.route.query = { search: 'ma' }
      const wrapper = await mountWithFilterStudents()

      expect(unreadChip(wrapper).props('count')).toBe(2)

      router.route.query = { search: 'jor' }
      await flushPromises()

      expect(unreadChip(wrapper).props('count')).toBe(0)
    })

    it('sorts by most recent session first by default', async () => {
      const wrapper = await mountWithFilterStudents()

      expect(
        wrapper.findComponent({ name: 'SortDropdown' }).props('modelValue')
      ).toBe('recent')
      expect(cardNames(wrapper)).toEqual(['Maya', 'Jordan', 'Mateo'])
    })

    it('sorts by oldest session first when "Oldest session" is picked', async () => {
      const wrapper = await mountWithFilterStudents()

      wrapper
        .findComponent({ name: 'SortDropdown' })
        .vm.$emit('update:modelValue', 'oldest')
      await flushPromises()

      expect(cardNames(wrapper)).toEqual(['Mateo', 'Jordan', 'Maya'])
    })

    it('offers "Alphabetically" as a sort option', async () => {
      const wrapper = await mountWithFilterStudents()

      expect(
        wrapper.findComponent({ name: 'SortDropdown' }).props('options')
      ).toContainEqual({ value: 'alphabetical', label: 'Alphabetically' })
    })

    it('sorts by first name when "Alphabetically" is picked', async () => {
      const wrapper = await mountWithFilterStudents()

      wrapper
        .findComponent({ name: 'SortDropdown' })
        .vm.$emit('update:modelValue', 'alphabetical')
      await flushPromises()

      expect(router.push).toHaveBeenCalledWith({
        query: { page: 1, sort: 'alphabetical' },
      })
      expect(cardNames(wrapper)).toEqual(['Jordan', 'Mateo', 'Maya'])
    })

    it('sorts alphabetically when the URL has sort=alphabetical', async () => {
      router.route.query = { sort: 'alphabetical' }

      const wrapper = await mountWithFilterStudents()

      expect(
        wrapper.findComponent({ name: 'SortDropdown' }).props('modelValue')
      ).toBe('alphabetical')
      expect(cardNames(wrapper)).toEqual(['Jordan', 'Mateo', 'Maya'])
    })

    it('ignores case and puts the most recent session first for the same name', async () => {
      router.route.query = { sort: 'alphabetical' }
      mockedNetworkService.getPastStudents.mockResolvedValue({
        pastStudents: [
          pastStudent({
            studentId: 'sam-older',
            firstName: 'Sam',
            subjectDisplayName: 'Algebra',
            createdAt: '2026-11-01T15:00:00',
          }),
          pastStudent({
            studentId: 'alex',
            firstName: 'alex',
            createdAt: '2026-10-01T15:00:00',
          }),
          pastStudent({
            studentId: 'sam-newer',
            firstName: 'Sam',
            subjectDisplayName: 'Biology',
            createdAt: '2026-11-09T15:00:00',
          }),
        ],
      })

      const wrapper = mountView()
      await flushPromises()

      const cards = wrapper.findAllComponents({ name: 'PersonCard' })
      expect(cards.map((card) => card.props('userId'))).toEqual([
        'alex',
        'sam-newer',
        'sam-older',
      ])
    })
  })
})
