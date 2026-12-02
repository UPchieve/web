import type { MessagePayload } from '@upchieve/api-contracts/tutor-bot'
import type { Uuid } from './shared'

export type TutorBotAddMessagePayload = MessagePayload & {
  sessionId?: Uuid
  snapshotBlob?: Blob
}

export type TutorBotSystemMessage = {
  senderUserType: 'system'
  message: string
}
