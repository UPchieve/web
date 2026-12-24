import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import SessionRecapView from '@/views/SessionRecapView.vue'
import ChatLog from '@/components/ChatLog.vue'
import LargeButton from '@/components/LargeButton.vue'
import RequestCoachButton from '@/components/RequestCoachButton.vue'
import type { SessionForSessionRecapPublic } from '@upchieve/api-contracts/sessions'
import NetworkService from '@/services/NetworkService'
import SessionService from '@/services/SessionService'
import { socket } from '@/socket'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionStore } from '@/stores/session'
import { useSocketStore } from '@/stores/socket'
import { useVolunteerStore } from '@/stores/volunteer'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { networkErrorFromServer } from '../helpers/network-error'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
})

function recapSession(
  overrides: Partial<SessionForSessionRecapPublic> = {}
): SessionForSessionRecapPublic {
  return {
    id: 's1',
    topic: 'math',
    topicIconLink: '/icon.png',
    subject: 'Algebra',
    subjectKey: 'algebraOne',
    createdAt: '2026-03-04T15:30:00.000Z',
    endedAt: '2026-03-04T16:30:00.000Z',
    timeTutored: 3600000,
    isFavorited: false,
    studentId: 'stu',
    studentFirstName: 'Ann',
    volunteerId: 'vol',
    volunteerFirstName: 'Cy',
    hasWhiteboardDoc: false,
    messages: [],
    ...overrides,
  }
}

type Options = {
  userType?: 'student' | 'volunteer' | 'teacher'
  directMessagesFlag?: boolean
  isRecapDmsAvailable?: boolean
  pastStudents?: { studentId: string; canDirectMessage: boolean }[]
  summary?: string
  user?: Record<string, unknown>
}

async function mountView({
  userType = 'volunteer',
  directMessagesFlag = false,
  isRecapDmsAvailable = false,
  pastStudents = [],
  summary = '',
  user = {},
}: Options = {}) {
  useUserStore().setUser({ id: 'me', userType, ...user } as never)
  useFeatureFlagsStore().toggleFlags[POSTHOG_FEATURE_FLAGS.DIRECT_MESSAGES] =
    directMessagesFlag
  vi.spyOn(NetworkService, 'getSessionRecap').mockResolvedValue({
    session: recapSession(),
    isRecapDmsAvailable,
    summary,
  })
  vi.spyOn(NetworkService, 'getPastStudents').mockResolvedValue({
    pastStudents,
  } as never)
  vi.spyOn(NetworkService, 'getProgressReportForSession').mockResolvedValue(
    'OK'
  )
  vi.spyOn(NetworkService, 'getSessionTranslations').mockResolvedValue({
    translations: [],
  })
  vi.spyOn(NetworkService, 'updateSessionLastSeen').mockResolvedValue(
    undefined as never
  )
  vi.spyOn(NetworkService, 'checkForUnreadDMs').mockResolvedValue({
    sessionsWithUnreadDMs: [],
  })
  vi.spyOn(SessionService, 'getRecapSessionForDms').mockResolvedValue({
    sessionData: { id: 's1', messages: [] },
  } as never)
  await router.push('/recap/s1')
  const wrapper = shallowMount(SessionRecapView, {
    global: { plugins: [router], renderStubDefaultSlot: true },
  })
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountView>>

const buttonLabelled = (w: Wrapper, label: string) =>
  w.findAllComponents(LargeButton).find((b) => b.text() === label)
const reportButton = (w: Wrapper) => w.find('[type="button"]')

let emit: MockInstance<typeof socket.emit>

beforeEach(() => {
  emit = vi.spyOn(socket, 'emit').mockReturnValue(socket)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('chat section', () => {
  it.each([
    {
      name: 'recap DMs unavailable',
      options: { isRecapDmsAvailable: false },
      expected: 'chat-log',
    },
    {
      name: 'recap DMs available and the direct messages flag is off',
      options: { isRecapDmsAvailable: true },
      expected: 'dms',
    },
    {
      name: 'student with the direct messages flag on',
      options: {
        userType: 'student',
        directMessagesFlag: true,
        isRecapDmsAvailable: true,
      },
      expected: 'chat-log',
    },
    {
      name: 'volunteer with the flag on whose student can direct message',
      options: {
        directMessagesFlag: true,
        isRecapDmsAvailable: true,
        pastStudents: [{ studentId: 'stu', canDirectMessage: true }],
      },
      expected: 'chat-log',
    },
    {
      name: 'volunteer with the flag on whose student cannot direct message',
      options: {
        directMessagesFlag: true,
        isRecapDmsAvailable: true,
        pastStudents: [{ studentId: 'stu', canDirectMessage: false }],
      },
      expected: 'dms',
    },
  ] as { name: string; options: Options; expected: 'chat-log' | 'dms' }[])(
    'shows $expected for $name',
    async ({ options, expected }) => {
      const wrapper = await mountView(options)

      expect(wrapper.findComponent(ChatLog).exists()).toBe(
        expected === 'chat-log'
      )
      expect(reportButton(wrapper).exists()).toBe(expected === 'dms')
    }
  )

  it('marks the recap as seen for a student with direct messages on', async () => {
    await mountView({ userType: 'student', directMessagesFlag: true })

    expect(NetworkService.updateSessionLastSeen).toHaveBeenCalledWith(
      's1',
      'me'
    )
  })

  it('swaps the Report button for Reported once the report is submitted', async () => {
    const wrapper = await mountView({ isRecapDmsAvailable: true })

    await reportButton(wrapper).trigger('click')
    const { modalTemplateProps } = useAppModalStore()
    expect(modalTemplateProps.source).toBe('recap')
    ;(modalTemplateProps.toggleReportSubmitted as () => void)()
    await flushPromises()

    expect(reportButton(wrapper).exists()).toBe(false)
    expect(wrapper.text()).toContain('Reported')
  })
})

describe('loading the recap', () => {
  it('sends a forbidden viewer to the dashboard', async () => {
    useUserStore().setUser({ id: 'me', userType: 'student' } as never)
    vi.spyOn(NetworkService, 'getSessionRecap').mockRejectedValue(
      networkErrorFromServer(403, { err: 'forbidden' })
    )
    await router.push('/recap/s1')

    shallowMount(SessionRecapView, { global: { plugins: [router] } })
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/dashboard')
  })

  it('keeps the page open on other errors', async () => {
    useUserStore().setUser({ id: 'me', userType: 'student' } as never)
    vi.spyOn(NetworkService, 'getSessionRecap').mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )
    await router.push('/recap/s1')

    shallowMount(SessionRecapView, { global: { plugins: [router] } })
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/recap/s1')
  })

  it.each([
    ['student', 1],
    ['volunteer', 1],
    ['teacher', 0],
  ] as const)(
    'asks for translations unless a teacher is looking: %s',
    async (userType, requests) => {
      await mountView({ userType })
      expect(NetworkService.getSessionTranslations).toHaveBeenCalledTimes(
        requests
      )
    }
  )

  it('shows the session summary to a student after Show summary', async () => {
    useFeatureFlagsStore().toggleFlags[
      POSTHOG_FEATURE_FLAGS.GET_SESSION_SUMMARY
    ] = true
    const wrapper = await mountView({
      userType: 'student',
      summary: 'You practiced factoring.',
    })
    expect(wrapper.text()).not.toContain('You practiced factoring.')

    await buttonLabelled(wrapper, 'Show summary')!.trigger('click')

    expect(wrapper.text()).toContain('You practiced factoring.')
  })

  it('offers a student another session with the same coach', async () => {
    useFeatureFlagsStore().toggleFlags[
      POSTHOG_FEATURE_FLAGS.STUDENT_REQUEST_SPECIFIC_VOLUNTEER_SESSIONS
    ] = true
    const wrapper = await mountView({ userType: 'student' })
    expect(wrapper.findComponent(RequestCoachButton).exists()).toBe(true)

    useSessionStore().$patch({ session: { id: 'current' } } as never)
    await flushPromises()

    expect(wrapper.findComponent(RequestCoachButton).exists()).toBe(false)
  })
})

describe('exclusive request banner', () => {
  it('takes a volunteer to the requested session', async () => {
    useVolunteerStore().$patch({
      allOpenSessions: [
        {
          id: 'x1',
          type: 'readingWriting',
          subTopic: 'readingOne',
          isExclusive: true,
          requestedVolunteerId: 'me',
          student: { id: 'stu' },
        },
      ],
    } as never)
    const wrapper = await mountView({
      user: { isOnboarded: true, isApproved: true, subjects: ['readingOne'] },
    })

    await buttonLabelled(wrapper, 'Join now')!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe(
      '/session/reading-writing/reading-one/x1'
    )
  })
})

describe('recap socket room', () => {
  it('joins the room once connected and leaves on unmount', async () => {
    const wrapper = await mountView({ isRecapDmsAvailable: true })
    expect(emit).not.toHaveBeenCalledWith(
      'sessions/recap:join',
      expect.anything()
    )

    useSocketStore().$patch({ isConnected: true })
    await flushPromises()
    expect(emit).toHaveBeenCalledWith('sessions/recap:join', {
      sessionId: 's1',
    })

    useDirectMessagesStore().setRecapSession({ id: 's1', messages: [] })
    wrapper.unmount()
    await flushPromises()

    expect(emit).toHaveBeenCalledWith('sessions/recap:leave', {
      sessionId: 's1',
    })
    expect(useDirectMessagesStore().recapSession).toEqual({})
  })

  it('does not join the room when recap DMs are unavailable', async () => {
    await mountView({ isRecapDmsAvailable: false })

    useSocketStore().$patch({ isConnected: true })
    await flushPromises()

    expect(emit).not.toHaveBeenCalledWith(
      'sessions/recap:join',
      expect.anything()
    )
  })
})
