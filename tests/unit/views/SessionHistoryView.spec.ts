import { shallowMount, flushPromises } from '@vue/test-utils'
import SessionHistoryView from '@/views/SessionHistoryView.vue'
import { describe, beforeEach, it, vi } from 'vitest'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { axiosResponse } from '../fixtures/axios-response'

vi.mock('@/services/NetworkService')

const mockedNetworkService = vi.mocked(NetworkService)

const ROUTE_PATH = '/sessions/history'
const DEFAULT_ROUTE_QUERY = {
  firstName: 'Malzie',
  subjectName: 'prealgebra',
  studentId: 'stu-123',
  volunteerId: 'coach-456',
  hasUnreadDMs: 'false',
}
async function getWrapper(
  overrides: { route?: { path: string; query: Record<string, string> } } = {}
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
  return shallowMount(SessionHistoryView, { global: { plugins: [router] } })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('Filtering sessions', () => {
  beforeEach(() => {
    mockedNetworkService.getSessionHistory.mockResolvedValue(
      axiosResponse({ pastSessions: [] })
    )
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
