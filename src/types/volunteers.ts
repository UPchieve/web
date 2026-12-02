import type { ISODateString, Uuid } from './shared'
import type { DAYS, HOURS } from './availability'

export type DirectMessageUnavailableReason = 'NOT_ENABLED' | 'UNAVAILABLE'

export type PastStudent = {
  studentId: Uuid
  firstName: string
  sessionId: Uuid
  subjectName: string
  subjectDisplayName: string
  createdAt: ISODateString
  timeTutored: number
  canDirectMessage: boolean
  directMessageUnavailableReason?: DirectMessageUnavailableReason
}

export type PastStudentsResponse = {
  pastStudents: PastStudent[]
}

export type VolunteerToReviewPublic = {
  id: Uuid
  _id: Uuid
  firstName: string
  lastName: string
  firstname: string
  lastname: string
  email: string
  createdAt: ISODateString
  readyForReviewAt: ISODateString
}

export type VolunteersToReviewResponse = {
  volunteers: VolunteerToReviewPublic[]
  isLastPage: boolean
}

export type AvailabilityAggregation = {
  daysOfWeek?: DAYS[]
  timesOfDay?: HOURS[]
  table: number[][]
  min?: number
  max?: number
}

export type AggregateAvailabilitiesResponse = {
  msg: 'Users retreived from database'
  aggAvailabilities: AvailabilityAggregation
}

export type LastHoursUpdatedResponse = {
  lastUpdated: string
}

export type VolunteerPresenceResponse = {
  presenceBySubject: { [subjectName: string]: number }
}
