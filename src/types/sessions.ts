import type { SessionMessagePublic } from '@upchieve/api-contracts/sessions'
import type { DateString, Uuid } from './shared'

export type SessionMessageType = 'audio-transcription'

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
  studentGradeLevel?: string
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

export type ChatLogMessage = SessionMessagePublic & { type?: string }

export type SessionTranslation = {
  user: string
  contents: string
  translation?: string
  outcome: 'translated' | 'failed'
}

export type SessionTranslationsResponse = {
  translations: SessionTranslation[]
}

export type CheckInReason = 'missed offer' | 'idle'

export type CheckIn = {
  reason: CheckInReason
  expiresAt: string
}

export type CheckInToQueueResponse = {
  checkedIn: boolean
}
