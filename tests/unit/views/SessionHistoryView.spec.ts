import { shallowMount, flushPromises } from '@vue/test-utils'
import SessionHistoryView from '@/views/SessionHistoryView.vue'
import { describe, beforeEach, it, expect, vi, type MockInstance } from 'vitest'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

let getSessionHistory: MockInstance<typeof NetworkService.getSessionHistory>

const ROUTE_PATH = '/sessions/history'
const DEFAULT_ROUTE_QUERY = {
  firstName: 'Malzie',
  subjectName: 'prealgebra',
  studentId: 'stu-123',
  volunteerId: 'coach-456',
  hasUnreadDMs: 'false',
}
async function getWrapper(
  overrides: {
    route?: { path: string; query: Record<string, string> }
    errorHandler?: (...args: unknown[]) => void
  } = {}
) {
  const route = {
    path: ROUTE_PATH,
    query: DEFAULT_ROUTE_QUERY,
    ...(overrides.route ?? {}),
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: ROUTE_PATH, component: { template: '<div />' } }],
  })
  await router.push(route)
  useUserStore().setUser({ userType: 'volunteer' })
  return shallowMount(SessionHistoryView, {
    global: {
      plugins: [router],
      config: { errorHandler: overrides.errorHandler },
    },
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  getSessionHistory = vi.spyOn(NetworkService, 'getSessionHistory')
})

describe('Filtering sessions', () => {
  beforeEach(() => {
    getSessionHistory.mockResolvedValue({
      pastSessions: [],
    })
  })

  const testCases = [
    {
      query: DEFAULT_ROUTE_QUERY,
      expectedFilters: { ...DEFAULT_ROUTE_QUERY, hasUnreadDMs: false },
      comment:
        'Correctly converts "false" string in route params to false boolean',
    },
    {
      query: { ...DEFAULT_ROUTE_QUERY, hasUnreadDMs: 'true' },
      expectedFilters: { ...DEFAULT_ROUTE_QUERY, hasUnreadDMs: true },
      comment:
        'Correctly converts "true" string in route params to trueboolean',
    },
    {
      query: {
        firstName: '',
        subjectName: '',
        studentId: '',
        volunteerId: '',
        hasUnreadDMs: '',
      },
      expectedFilters: {
        firstName: '',
        subjectName: '',
        studentId: '',
        volunteerId: '',
        hasUnreadDMs: false,
      },
      comment: 'Correctly converts filters not provided in the query params',
    },
  ]
  it.each(testCases)(
    `Pulls initial filters from the route's query parameters`,
    async (testCase: { query: any; expectedFilters: any; comment: string }) => {
      const mockRoute = {
        path: ROUTE_PATH,
        query: {
          ...testCase.query,
        },
      }
      const wrapper = await getWrapper({ route: mockRoute })
      await flushPromises()
      await nextTick()
      await nextTick()
      expect(wrapper.vm.filters, testCase.comment).toEqual(
        testCase.expectedFilters
      )
    }
  )
})

describe('Loading the history succeeds', () => {
  it('lists the returned session', async () => {
    getSessionHistory.mockResolvedValue({
      pastSessions: [
        {
          id: 's1',
          topic: 'math',
          topicIconLink: 'icon.svg',
          subject: 'Prealgebra',
          createdAt: '2026-03-04T15:30:00.000Z',
          timeTutored: 600000,
          isFavorited: false,
          studentId: 'stu-123',
          studentFirstName: 'Malzie',
          volunteerId: 'coach-456',
          volunteerFirstName: 'Pat',
        },
      ],
    })
    const wrapper = await getWrapper({
      route: { path: ROUTE_PATH, query: {} },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Prealgebra')
  })
})

describe('Loading the history fails', () => {
  const ERROR_TEXT =
    'We were unable to load your history. Please try again later.'

  beforeEach(() => {
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
  })

  it('shows the load error on a server error', async () => {
    getSessionHistory.mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )
    const wrapper = await getWrapper()
    await flushPromises()

    expect(wrapper.text()).toContain(ERROR_TEXT)
  })

  it('logs the server message on a server error', async () => {
    getSessionHistory.mockRejectedValue(
      networkErrorFromServer(500, { err: 'boom' })
    )
    await getWrapper()
    await flushPromises()

    expect(LoggerService.noticeError).toHaveBeenCalledWith('boom')
  })

  it('rethrows and logs nothing when the request got no response', async () => {
    const failure = networkFailure()
    getSessionHistory.mockRejectedValue(failure)
    const errorHandler = vi.fn()
    await getWrapper({ errorHandler })
    await flushPromises()

    expect(errorHandler).toHaveBeenCalledWith(
      failure,
      expect.anything(),
      expect.anything()
    )
    expect(LoggerService.noticeError).not.toHaveBeenCalled()
  })
})
