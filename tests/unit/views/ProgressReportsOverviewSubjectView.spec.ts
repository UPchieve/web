import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import LargeButton from '@/components/LargeButton.vue'
import CaretIcon from '@/assets/caret.svg'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'
import ProgressReportsOverviewSubjectView from '@/views/ProgressReportsOverviewSubjectView.vue'
import { axiosResponse } from '../fixtures/axios-response'

vi.mock('exponential-backoff', () => ({
  backOff: (request: () => unknown) => request(),
}))
vi.mock('@/services/NetworkService')
vi.mock('@/services/LoggerService')
vi.mock('@/services/AnalyticsService')

const mockedNetworkService = vi.mocked(NetworkService)

const SUBJECT = {
  algebraOne: {
    name: 'algebraOne',
    displayName: 'Algebra 1',
    topicName: 'math',
    topicIconLink: 'math.svg',
  },
}

function detail(
  focusArea: 'strength' | 'practiceArea',
  infoType: 'recommendation' | 'reason',
  content: string
) {
  return { id: 'detail', content, focusArea, infoType }
}

const LATEST_REPORT = {
  id: 'report-2',
  status: 'complete',
  summary: { overallGrade: 85, summary: 'Nice work' },
  concepts: [
    {
      id: 'c1',
      name: 'Fractions',
      grade: 60,
      details: [detail('practiceArea', 'recommendation', 'Review ')],
    },
    {
      id: 'c2',
      name: 'Graphs',
      grade: 70,
      details: [
        detail('practiceArea', 'recommendation', 'Plot more'),
        detail('practiceArea', 'reason', 'ignored'),
      ],
    },
    {
      id: 'c3',
      name: 'Factoring',
      grade: 90,
      details: [detail('strength', 'reason', 'a')],
    },
    {
      id: 'c4',
      name: 'Factoring',
      grade: 95,
      details: [detail('strength', 'reason', 'b')],
    },
  ],
}

const SUMMARIES = [
  {
    id: 's2',
    overallGrade: 85,
    sessionCreatedAt: '2026-10-15T12:00:00Z',
    reportId: 'report-2',
    reportReadAt: '2026-10-16T00:00:00Z',
  },
  {
    id: 's1',
    overallGrade: 72,
    sessionCreatedAt: '2026-09-15T12:00:00Z',
    reportId: 'report-1',
  },
]

const SESSIONS = [
  {
    id: 'session-1',
    topic: 'math',
    topicIconLink: 'math.svg',
    subject: 'Algebra 1',
  },
  {
    id: 'session-2',
    topic: 'math',
    topicIconLink: 'math.svg',
    subject: 'Algebra 1',
  },
]

type Wrapper = Awaited<ReturnType<typeof getWrapper>>['wrapper']

const buttonLabelled = (w: Wrapper, label: string) =>
  w.findAllComponents(LargeButton).find((b) => b.text() === label)!
const nextPage = (w: Wrapper) => w.findAllComponents(CaretIcon)[1]

async function getWrapper({
  subjects = SUBJECT as Record<string, unknown>,
} = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/progress-reports/:subject',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push('/progress-reports/algebra-one')
  const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
  useUserStore().setUser({ firstName: 'Sam' })
  useSubjectsStore().$patch({ subjects } as never)
  const wrapper = shallowMount(ProgressReportsOverviewSubjectView, {
    global: { plugins: [router], renderStubDefaultSlot: true },
  })
  await flushPromises()
  return { wrapper, push }
}

beforeEach(() => {
  vi.resetAllMocks()
  mockedNetworkService.getProgressReportSummariesForSubject.mockResolvedValue(
    axiosResponse(SUMMARIES) as never
  )
  mockedNetworkService.getLatestProgressReportOverviewForSubject.mockResolvedValue(
    axiosResponse(LATEST_REPORT) as never
  )
  mockedNetworkService.getProgressReportsForSubject.mockResolvedValue(
    axiosResponse({ sessions: SESSIONS, page: 1, isLastPage: false }) as never
  )
})

describe('page states', () => {
  it('shows the unsupported-subject message when the subject is unknown', async () => {
    const { wrapper } = await getWrapper({ subjects: {} })

    expect(wrapper.text()).toContain("we currently don't have support")
  })

  it('logs the failure when loading the report fails', async () => {
    mockedNetworkService.getProgressReportSummariesForSubject.mockRejectedValue(
      new Error('boom')
    )
    await getWrapper()

    expect(LoggerService.noticeError).toHaveBeenCalled()
  })

  it('shows the not-enough-data state when there are no summaries', async () => {
    mockedNetworkService.getProgressReportSummariesForSubject.mockResolvedValue(
      axiosResponse([]) as never
    )
    const { wrapper } = await getWrapper()

    expect(wrapper.text()).toContain('we need a bit more data')
  })
})

describe('report content', () => {
  it('requests data for the camel-cased route subject', async () => {
    await getWrapper()

    expect(
      mockedNetworkService.getProgressReportSummariesForSubject
    ).toHaveBeenCalledWith('algebraOne')
    expect(
      mockedNetworkService.getProgressReportsForSubject
    ).toHaveBeenCalledWith('algebraOne', 1)
  })

  it('shows the grade label and the highest-graded strength once', async () => {
    const { wrapper } = await getWrapper()

    expect(wrapper.text()).toContain('Satisfactory')
    expect(wrapper.text().match(/Factoring/g)).toHaveLength(1)
  })

  it('lists recommendations for practice areas, best-graded first', async () => {
    const { wrapper } = await getWrapper()

    expect(wrapper.text()).toMatch(/Graphs: Plot more\s*Fractions: Review/)
  })

  it('marks only the unread reports as read', async () => {
    await getWrapper()

    expect(
      mockedNetworkService.updateProgressReportsReadStatus
    ).toHaveBeenCalledWith(['report-1'])
  })
})

describe('session list', () => {
  it('loads the next page and shows its number', async () => {
    const { wrapper } = await getWrapper()

    await nextPage(wrapper).trigger('click')
    await flushPromises()

    expect(
      mockedNetworkService.getProgressReportsForSubject
    ).toHaveBeenLastCalledWith('algebraOne', 2)
    expect(wrapper.text()).toMatch(/Previous\s*2\s*Next/)
  })

  it('shows a message and stays on the same page when loading sessions fails', async () => {
    const { wrapper } = await getWrapper()
    mockedNetworkService.getProgressReportsForSubject.mockRejectedValue(
      new AxiosError('bad', '500', undefined, undefined, {
        data: { err: 'bad' },
      } as never)
    )

    await nextPage(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('unable to load your analyzed sessions')
    expect(wrapper.text()).toMatch(/Previous\s*1\s*Next/)
  })

  it('opens the session recap', async () => {
    const { wrapper, push } = await getWrapper()

    await buttonLabelled(wrapper, 'Session recap').trigger('click')

    expect(push).toHaveBeenCalledWith('/sessions/session-1/recap')
  })

  it('starts a session request for the subject', async () => {
    const { wrapper, push } = await getWrapper()

    await buttonLabelled(wrapper, 'Start a new Algebra 1 session').trigger(
      'click'
    )

    expect(push).toHaveBeenCalledWith('/session/math/algebraOne/')
  })
})
