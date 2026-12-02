import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { minutesInMs } from '@/utils/time-utils'
import type { ProgressReportOverviewSubjectStatPublic } from '@upchieve/api-contracts/progress-reports'

function noticeResponseError(error: unknown) {
  if (!isNetworkError(error) || error.status === undefined) {
    throw error
  }
  LoggerService.noticeError(error.serverMessage)
}

export type ProgressReportOverviewSubjectStats =
  ProgressReportOverviewSubjectStatPublic

export const useProgressReportsStore = defineStore('progress-reports', () => {
  const progressReportOverviewSubjectStats = ref<
    ProgressReportOverviewSubjectStats[]
  >([])
  const latestProgressReportOverview = ref<Record<string, unknown>>({})
  const progressReportIntervalId = ref<ReturnType<typeof setInterval> | null>(
    null
  )

  const hasUnreadProgressOverviewReports = computed(() =>
    progressReportOverviewSubjectStats.value.some(
      (subject) => subject.totalUnreadReports > 0
    )
  )

  function setProgressReportOverviewSubjectStats(
    stats: ProgressReportOverviewSubjectStats[]
  ) {
    progressReportOverviewSubjectStats.value = stats
  }

  async function progressReport() {
    try {
      return await NetworkService.getUnreadProgressReports()
    } catch (error) {
      noticeResponseError(error)
    }

    return null
  }

  async function getProgressReportOverviewSubjectStats() {
    if (useUserStore().isVolunteer) return

    const report = await progressReport()
    setProgressReportOverviewSubjectStats(report ?? [])

    if (progressReportIntervalId.value) {
      clearInterval(progressReportIntervalId.value)
    }

    progressReportIntervalId.value = setInterval(async () => {
      const report = await progressReport()
      setProgressReportOverviewSubjectStats(report ?? [])
    }, minutesInMs(3))
  }

  async function updateProgressReportsReadStatus({
    reportIds,
    subjectName,
  }: {
    reportIds: Array<string>
    subjectName: string
  }) {
    try {
      if (reportIds?.length) {
        //don't wait for the response since the DB isn't the source of truth immediately
        NetworkService.updateProgressReportsReadStatus(reportIds)
      }

      setProgressReportOverviewSubjectStats(
        progressReportOverviewSubjectStats.value.map((subjectStats) =>
          subjectStats.subject === subjectName
            ? {
                ...subjectStats,
                totalUnreadReports: 0,
              }
            : subjectStats
        )
      )
    } catch (error) {
      noticeResponseError(error)
    }
  }

  return {
    progressReportOverviewSubjectStats,
    latestProgressReportOverview,
    progressReportIntervalId,
    hasUnreadProgressOverviewReports,
    setProgressReportOverviewSubjectStats,
    getProgressReportOverviewSubjectStats,
    updateProgressReportsReadStatus,
    progressReport,
  }
})
