import type { SessionMessagePublic as SessionMessageContract } from '@upchieve/api-contracts/sessions'
import type { DateString, Uuid } from './shared'

export type SessionMessageType = 'audio-transcription'

export type VolunteerPublicProfileInfoShared = {
  occupation?: string[]
  numSessionsTutored?: number
  numStudentsHelped?: number
  totalVolunteerHours?: number
}

export type SessionUserInfoPublic = {
  // TODO: migrate all uses of `_id` to `id`
  _id: Uuid
  id: Uuid
  // TODO: remove `firstname` in favor of `firstName`. The frontend must be refactored first
  firstname: string
  firstName: string
  gradeLevel?: number
  // Only populated for the volunteer side of a session - backs the "share
  // info with students" feature.
  publicProfileStats?: VolunteerPublicProfileInfoShared
}

export type SessionMessagePublic = {
  user: Uuid
  contents: string
  createdAt: Date
}

export type ToolTypes = 'whiteboard' | 'documenteditor'

export type CurrentSessionPublic = {
  _id: Uuid
  id: Uuid
  studentId: Uuid
  volunteerId?: Uuid
  student: SessionUserInfoPublic
  volunteer?: SessionUserInfoPublic
  volunteerJoinedAt?: Date
  messages: SessionMessagePublic[]
  toolType: ToolTypes
  docEditorVersion?: number
  studentBannedFromLiveMedia?: boolean
  volunteerBannedFromLiveMedia?: boolean
  volunteerLanguages?: string[]
  // TODO: Rename this property, this refers to a topic's name
  type: string
  subTopic: string
  requestedVolunteerId?: Uuid
  openedToAllAt?: string
  createdAt: Date
  endedAt?: Date
  endedBy?: Uuid
}

type Message = {
  sessionId: Uuid
  contents: string
  createdAt: DateString | Date
}

export type ChatBotMessage = Message & {
  user: null
  hasHtml: boolean
}

type SystemMessage = Message & {
  user: null
  isSystemMessage: boolean
}

export type UserMessage = Message & {
  isVolunteer: boolean
  userType: string
  user: Uuid
  type?: SessionMessageType
  transcript?: string
  zoomMessageId?: string
  msgId?: string
}

export type PendingMessage = Message & {
  user: Uuid
  userType: string
  type: 'audio-transcription'
  msgId: string
  transcript?: string
}

export type SessionMessage =
  | UserMessage
  | SystemMessage
  | ChatBotMessage
  | PendingMessage

export type SessionOffer = {
  sessionId: string
  subject: string
  subjectDisplayName: string
  topic: string
  studentFirstName: string
  expiresAt: string
}

export type SessionOfferClosed = {
  sessionId: string
  outcome: 'declined' | 'expired' | 'accepted' | 'withdrawn-by-student'
}

export type Meeting = {
  MeetingId: string
}

export type Attendee = {
  AttendeeId: string
  ExternalUserId?: string
}

export type SessionMeetingResponse = {
  meeting: Meeting
  attendee: Attendee
  partnerAttendee: Attendee | null
}

export type ChatLogMessage = SessionMessageContract & { type?: string }
