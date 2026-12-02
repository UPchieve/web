import type { ISODateString, Uuid } from './shared'

export type {
  DirectMessagePublic as DirectMessage,
  DirectMessagesResponse,
  ReportDirectMessagePayload,
  ReportDirectMessageResponse,
  SendDirectMessagePayload,
  NewDirectMessageEvent,
  DirectMessageErrorEvent,
  GetOrCreateConversationResponse,
  UnreadDirectMessagesResponse,
} from '@upchieve/api-contracts/direct-messages'

export type GetOrCreateConversationRequest = {
  partnerId: Uuid
}

export type DirectMessageReviewConversation = {
  id: Uuid
  studentId: Uuid
  volunteerId: Uuid
  studentName: string
  volunteerName: string
}

export type DirectMessageReviewSummary = DirectMessageReviewConversation & {
  oldestFlagAt: ISODateString
  pendingFlags: number
  reasons: string[]
}

export type DirectMessageReviewFlag = {
  id: Uuid
  category: string
  createdAt: ISODateString
  censoredMessage?: string
  senderId?: Uuid
  blocked?: boolean
  censoredBy?: string
  reasons?: string[]
  reportMessage?: string
  reportReason?: string
  reportingUserId?: Uuid
  reportedUserId?: Uuid
}

export type DirectMessageReviewMessage = {
  id: Uuid
  senderId: Uuid
  contents: string
  createdAt: ISODateString
}

export type DirectMessageReviewHistory = {
  messages: DirectMessageReviewMessage[]
  hasMore: boolean
}

export type DirectMessageReview = DirectMessageReviewHistory & {
  conversation: DirectMessageReviewConversation
  flags: DirectMessageReviewFlag[]
}
