import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useProgressReportsStore } from '@/stores/progress-reports'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import {
  actualNetworkErrorFromServer,
  actualNetworkFailure,
  restoreIsNetworkError,
} from '../helpers/network-error'

vi.mock('@/services/NetworkService')

const STATS = [
  {
    subject: 'algebraOne',
    totalUnreadReports: 2,
    overallGrade: 80,
    latestReportCreatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    subject: 'biology',
    totalUnreadReports: 1,
    overallGrade: 90,
    latestReportCreatedAt: '2026-01-01T00:00:00.000Z',
  },
]

describe('progress reports store', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    await restoreIsNetworkError()
    useUserStore().setUser({ userType: 'student' })
    vi.mocked(NetworkService.getUnreadProgressReports).mockResolvedValue(STATS)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('has unread reports while any subject has unread reports', () => {
    const store = useProgressReportsStore()
    expect(store.hasUnreadProgressOverviewReports).toBe(false)
    store.setProgressReportOverviewSubjectStats(STATS)
    expect(store.hasUnreadProgressOverviewReports).toBe(true)
  })

  it('marks only the read subject as read', async () => {
    const store = useProgressReportsStore()
    store.setProgressReportOverviewSubjectStats(STATS)

    await store.updateProgressReportsReadStatus({
      reportIds: ['r1'],
      subjectName: 'algebraOne',
    })

    expect(NetworkService.updateProgressReportsReadStatus).toHaveBeenCalledWith(
      ['r1']
    )
    expect(
      store.progressReportOverviewSubjectStats.map((s) => s.totalUnreadReports)
    ).toEqual([0, 1])
  })

  it('polls every 3 minutes and restarts the poll on a repeat call', async () => {
    vi.useFakeTimers()
    const store = useProgressReportsStore()

    await store.getProgressReportOverviewSubjectStats()
    await store.getProgressReportOverviewSubjectStats()
    expect(store.progressReportOverviewSubjectStats).toEqual(STATS)
    vi.mocked(NetworkService.getUnreadProgressReports).mockClear()

    await vi.advanceTimersByTimeAsync(3 * 60 * 1000)
    expect(NetworkService.getUnreadProgressReports).toHaveBeenCalledTimes(1)
  })

  it('does nothing for volunteers', async () => {
    useUserStore().setUser({ userType: 'volunteer' })
    const store = useProgressReportsStore()

    await store.getProgressReportOverviewSubjectStats()

    expect(NetworkService.getUnreadProgressReports).not.toHaveBeenCalled()
    expect(store.progressReportIntervalId).toBeNull()
  })

  describe('when loading the unread reports fails', () => {
    it('logs the server message and clears the stats', async () => {
      const noticeError = vi
        .spyOn(LoggerService, 'noticeError')
        .mockImplementation(() => undefined)
      vi.mocked(NetworkService.getUnreadProgressReports).mockRejectedValue(
        await actualNetworkErrorFromServer(500, { err: 'boom' })
      )
      const store = useProgressReportsStore()
      store.setProgressReportOverviewSubjectStats(STATS)
      vi.useFakeTimers()

      await store.getProgressReportOverviewSubjectStats()

      expect(noticeError).toHaveBeenCalledWith('boom')
      expect(store.progressReportOverviewSubjectStats).toEqual([])
    })

    it('rejects when the request got no response', async () => {
      const failure = await actualNetworkFailure()
      vi.mocked(NetworkService.getUnreadProgressReports).mockRejectedValue(
        failure
      )

      await expect(useProgressReportsStore().progressReport()).rejects.toBe(
        failure
      )
    })
  })
})
