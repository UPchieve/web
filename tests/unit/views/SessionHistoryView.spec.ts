import { shallowMount, flushPromises } from '@vue/test-utils'
import SessionHistoryView from '@/views/SessionHistoryView.vue'
import { describe, beforeEach, it, expect, vi, type MockInstance } from 'vitest'
import LoggerService from '@/services/LoggerService'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { EVENTS } from '@/consts'
import PaginationControls from '@/components/PresentationComponents/PaginationControls.vue'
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

describe('Paging', () => {
  function sessions(count: number) {
    return Array.from({ length: count }, (_, i) => ({
      id: `s${i + 1}`,
      topic: 'math',
      topicIconLink: 'icon.svg',
      subject: `Subject ${i + 1}`,
      createdAt: '2026-03-04T15:30:00.000Z',
      timeTutored: 600000,
      isFavorited: false,
      studentId: 'stu-123',
      studentFirstName: i === 0 ? 'Sam' : 'Malzie',
      volunteerId: 'coach-456',
      volunteerFirstName: 'Pat',
    }))
  }

  async function openPage(page: number, sessionCount = 12) {
    getSessionHistory.mockResolvedValue({
      pastSessions: sessions(sessionCount),
    })
    const wrapper = await getWrapper({
      route: { path: ROUTE_PATH, query: { page: String(page) } },
    })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
  })

  it('gives the pager the open page and the page count', async () => {
    const wrapper = await openPage(2)

    expect(wrapper.findComponent(PaginationControls).props()).toEqual({
      currentPage: 2,
      totalPages: 3,
    })
  })

  it('opens the page in the URL', async () => {
    const wrapper = await openPage(3)

    expect(wrapper.text()).toContain('Subject 11')
    expect(wrapper.text()).not.toContain('Subject 5')
  })

  it('keeps a filter chosen on a later page and goes back to page 1', async () => {
    const wrapper = await openPage(3)

    wrapper
      .findComponent({ name: 'FormSearchableSelect' })
      .vm.$emit('update:modelValue', 'Sam')
    await flushPromises()

    expect(wrapper.vm.$route.query).toMatchObject({
      page: '1',
      firstName: 'Sam',
    })
  })

  it('counts a step to the next page', async () => {
    const wrapper = await openPage(1)

    wrapper.findComponent(PaginationControls).vm.$emit('change', 2, 'next')

    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.USER_CLICKED_NEXT_SESSION_HISTORY_PAGE
    )
  })

  it('counts a step to the previous page', async () => {
    const wrapper = await openPage(2)

    wrapper.findComponent(PaginationControls).vm.$emit('change', 1, 'previous')

    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.USER_CLICKED_PREVIOUS_SESSION_HISTORY_PAGE
    )
  })

  it.each([2, 3])('counts a click on page number %i', async (page) => {
    const wrapper = await openPage(1)

    wrapper.findComponent(PaginationControls).vm.$emit('change', page, 'number')

    expect(AnalyticsService.captureEvent).toHaveBeenCalledExactlyOnceWith(
      EVENTS.USER_CLICKED_SESSION_HISTORY_PAGE_NUMBER,
      { page }
    )
  })

  it('hides the pager when there are no sessions', async () => {
    const wrapper = await openPage(1, 0)

    expect(wrapper.findComponent(PaginationControls).exists()).toBe(false)
  })
})
