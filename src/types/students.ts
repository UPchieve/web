import type { ISODateString, Uuid } from './shared'
import type { VolunteerPublicProfileInfoShared } from './sessions'
import type { VolunteerStatus } from './users'

export type PastVolunteerSession = {
  sessionId: Uuid
  subjectName: string
  subjectDisplayName: string
  createdAt: ISODateString
  timeTutored: number
}

export type PastVolunteer = {
  volunteerId: Uuid
  firstName: string
  numSessions: number
  lastSession: PastVolunteerSession
  isFavorite: boolean
  publicProfileStats: VolunteerPublicProfileInfoShared
  subjects: string[]
  isUnavailable?: boolean
}

export type PastVolunteersResponse = {
  pastVolunteers: PastVolunteer[]
}

export type VolunteerStatusesResponse = {
  statuses: Record<Uuid, VolunteerStatus>
}

export type IneligibleStudentsWithSchoolInfoPublic = {
  email: string
  zipCode?: string
  medianIncome?: number
  schoolId?: Uuid
  schoolName?: string
  schoolState?: string
  schoolCity?: string
  schoolZipCode?: string
  isApproved?: boolean
  ipAddress?: string
  createdAt: ISODateString
}

export type IneligibleStudentsResponse = {
  ineligibleStudents: IneligibleStudentsWithSchoolInfoPublic[]
  isLastPage: boolean
}

export type RemainingFavoriteAmountResponse = {
  remaining: number
}

export type IsFavoriteVolunteerResponse = {
  isFavorite: boolean
}
