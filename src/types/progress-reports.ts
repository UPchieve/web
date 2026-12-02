import type { ISODateString, Uuid } from './shared'

export type ProgressReportStatuses =
  | 'pending'
  | 'processing'
  | 'error'
  | 'complete'

export type ProgressReportFocusAreas = 'strength' | 'practiceArea'

export type ProgressReportInfoTypes = 'recommendation' | 'reason'

export type ProgressReportDetailPublic = {
  id: Uuid
  content: string
  focusArea: ProgressReportFocusAreas
  infoType: ProgressReportInfoTypes
}

export type ProgressReportSummaryPublic = {
  id: Uuid
  summary: string
  overallGrade: number
  details: ProgressReportDetailPublic[]
  createdAt: ISODateString
  reportId: Uuid
  sessionCreatedAt: ISODateString
  reportReadAt?: ISODateString
}

export type ProgressReportConceptPublic = {
  id: Uuid
  name: string
  description: string
  grade: number
  details: ProgressReportDetailPublic[]
  createdAt: ISODateString
  reportId: Uuid
  reportReadAt?: ISODateString
}

export type ProgressReportInfoPublic = {
  id: Uuid
  status: ProgressReportStatuses
  createdAt: ISODateString
  readAt?: ISODateString
}

export type ProgressReportPublic = ProgressReportInfoPublic & {
  summary: ProgressReportSummaryPublic
  concepts: ProgressReportConceptPublic[]
}

export type ProgressReportSessionPublic = {
  id: Uuid
  topic: string
  topicIconLink: string
  subject: string
  createdAt: ISODateString
}

export type ProgressReportOverviewSubjectStatPublic = {
  subject: string
  totalUnreadReports: number
  overallGrade: number
  latestReportCreatedAt: ISODateString
}

export type ProgressReportSessionPaginateResponse = {
  sessions: ProgressReportSessionPublic[]
  page: number
  isLastPage: boolean
}
