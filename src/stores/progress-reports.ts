import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { minutesInMs } from '@/utils/time-utils'
import type { ProgressReportOverviewSubjectStatPublic } from '@/types/progress-reports'

function noticeResponseError(error: unknown) {
  if (!axios.isAxiosError<{ err?: string }>(error) || !error.response)
    throw error
  LoggerService.noticeError(error.response.data.err)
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
      const response = await NetworkService.getUnreadProgressReports()
      return response
    } catch (error) {
      noticeResponseError(error)
    }

    return null
  }

  async function getProgressReportOverviewSubjectStats() {
    if (useUserStore().isVolunteer) return

    const report = await progressReport()
    setProgressReportOverviewSubjectStats(report?.data ?? [])

    if (progressReportIntervalId.value) {
      clearInterval(progressReportIntervalId.value)
    }

    progressReportIntervalId.value = setInterval(async () => {
      const report = await progressReport()
      setProgressReportOverviewSubjectStats(report?.data ?? [])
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
