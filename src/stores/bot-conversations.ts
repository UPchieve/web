import { ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import { useSessionStore } from '@/stores/session'
import { useSubjectsStore } from '@/stores/subjects'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import LoggerService from '@/services/LoggerService'
import ModerationService from '@/services/ModerationService'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import type { Uuid } from '@/types/shared'
import type {
  TutorBotGeneratedMessagePublic,
  TutorBotHumanSenderType,
  TutorBotMessagePublic,
  TutorBotTranscriptPublic,
} from '@upchieve/api-contracts/tutor-bot'
import type { TutorBotSystemMessage } from '@/types/bot-conversations'
import { DISPLAY_CONTEXT } from '@/constants/bot-conversations'

type ConversationMessage =
  | TutorBotGeneratedMessagePublic
  | TutorBotMessagePublic
  | TutorBotSystemMessage

type CurrentConversationState =
  | (Omit<TutorBotTranscriptPublic, 'messages'> & {
      messages: ConversationMessage[]
    })
  | Record<string, never>

type SendMessagePayload = {
  message: string
  displayContext: DISPLAY_CONTEXT
  subjectId?: number
  source: string
}

function buildModerationError(
  failures: Record<string, string[]>,
  isVolunteer: boolean
) {
  return Object.entries(failures).reduce((message, [key, value], i) => {
    message += i > 0 ? ',' : ''
    if (key === 'profanity' && !isVolunteer) {
      message += ` ${key}`
    } else {
      message += ` ${key} (${value})`
    }
    return message
  }, 'Messages cannot contain personal information, profanity, or links to third party video services: ')
}

export const useBotConversationsStore = defineStore('botConversations', () => {
  const currentConversation = ref<CurrentConversationState>({})
  const messageIsSending = ref(false)
  const isFetchingConversation = ref(false)
  const errors = ref<string[]>([])
  const pendingTransferredConversationId = ref<Uuid | null>(null)

  function setCurrentConversation(conversation: CurrentConversationState) {
    currentConversation.value = conversation
  }
  function setMessageIsSending(isSending: boolean) {
    messageIsSending.value = isSending
  }
  function setIsFetchingConversation(isFetching: boolean) {
    isFetchingConversation.value = isFetching
  }
  function addToCurrentConversation(message: ConversationMessage) {
    if (!('messages' in currentConversation.value)) return
    currentConversation.value.messages = [
      ...currentConversation.value.messages,
      message,
    ]
  }
  function setError(error: string) {
    errors.value = errors.value.concat([error])
  }
  function clearErrors() {
    errors.value = []
  }
  function setPendingTransferredConversationId(conversationId: Uuid | null) {
    pendingTransferredConversationId.value = conversationId
  }

  async function setConversation(conversationId: Uuid) {
    if (
      'conversationId' in currentConversation.value &&
      currentConversation.value.conversationId === conversationId
    )
      return
    setCurrentConversation({})
    clearErrors()
    setIsFetchingConversation(true)
    try {
      const response =
        await NetworkService.getAllMessagesForBotConversation(conversationId)
      setCurrentConversation(response)
    } catch (e) {
      LoggerService.noticeError(e)
      setError('Can not set conversation')
    } finally {
      setIsFetchingConversation(false)
    }
  }

  function resetCurrentConversation() {
    setCurrentConversation({})
  }

  async function sendMessage({
    message,
    displayContext,
    subjectId,
    source,
  }: SendMessagePayload) {
    clearErrors()
    setMessageIsSending(true)

    // 1. Moderate (input stays put while this runs).
    const sessionId =
      'conversationId' in currentConversation.value
        ? currentConversation.value.sessionId
        : null
    const isClean = await ModerationService.checkIfMessageIsClean({
      message,
      sessionId: sessionId as string,
      source,
    })
    // When we have a sessionId, we get more granular moderation
    if (typeof isClean === 'object' && Object.keys(isClean.failures).length) {
      setError(
        buildModerationError(isClean.failures, useUserStore().user.isVolunteer)
      )
      setMessageIsSending(false)
      return false
    }

    if (!isClean) {
      setError(
        'Messages cannot contain personal information, profanity, or links to third party video services'
      )
      setMessageIsSending(false)
      return false
    }

    // 2. Moderation passed.
    if ('conversationId' in currentConversation.value) {
      // Fire-and-forget the send/receive so the textarea can clear right
      // after moderation. messageIsSending stays true until the network call
      // completes, so the typing indicator + disabled input both persist
      // while the bot generates its reply.
      sendMessageToConversation(message).finally(() =>
        setMessageIsSending(false)
      )
      return true
    }

    if (displayContext === DISPLAY_CONTEXT.STAND_ALONE) {
      if (!subjectId) {
        setError('Please select a subject')
        setMessageIsSending(false)
        return false
      }

      // First message: await so callers (e.g. StandaloneBotChatView) can
      // read the new conversationId out of the store and update the URL.
      try {
        await startStandaloneConversation({ message, subjectId })
        return errors.value.length === 0
      } finally {
        setMessageIsSending(false)
      }
    }

    setError('No active conversation')
    setMessageIsSending(false)
    return false
  }

  async function sendMessageToConversation(message: string) {
    clearErrors()
    try {
      if (!('conversationId' in currentConversation.value)) {
        setError('No active conversation')
        return
      }

      const sessionId = currentConversation.value.sessionId
      const currentSessionId = useSessionStore().session?.id
      const isStandAloneBotConversation =
        !sessionId || currentSessionId !== sessionId

      const toolType = useSessionStore().session?.toolType
      const isUpbotSessionEditorContextEnabled =
        useFeatureFlagsStore().isUpbotSessionEditorContextEnabled
      let snapshotBlob

      if (
        sessionId &&
        isUpbotSessionEditorContextEnabled &&
        toolType === 'whiteboard'
      ) {
        const zwibbler = useSessionStore().zwibbler
        if (zwibbler?.save) {
          const snapshotDataUrl = zwibbler.save({
            format: 'image/jpeg',
          })
          const response = await fetch(snapshotDataUrl)
          snapshotBlob = await response.blob()
        }
      }

      const userId = useUserStore().user.id
      const senderUserType = useUserStore().userType as TutorBotHumanSenderType
      const conversationId = currentConversation.value.conversationId
      const subject =
        useSubjectsStore().subjectsById[currentConversation.value.subjectId]
      const subjectName = useSessionStore().session?.subTopic ?? subject?.name

      if (isStandAloneBotConversation) {
        const optimisticMessage = {
          message,
          senderUserType,
          tutorBotConversationId: conversationId,
          userId,
        }
        addToCurrentConversation(optimisticMessage as ConversationMessage)
      }

      const results = await NetworkService.sendTutorBotMessage({
        userId,
        conversationId,
        message,
        senderUserType,
        sessionId,
        subjectName,
        snapshotBlob,
      })

      if (isStandAloneBotConversation) {
        addToCurrentConversation(results.botResponse)
      }

      AnalyticsService.captureEvent(EVENTS.AI_TUTOR_SEND_MESSAGE)
    } catch (e) {
      LoggerService.noticeError(e)
      setError('Can not send message')
    }
  }

  async function startStandaloneConversation({
    message,
    subjectId,
    sessionId,
  }: {
    message: string
    subjectId: number
    sessionId?: string
  }) {
    setCurrentConversation({})
    clearErrors()
    setIsFetchingConversation(true)

    try {
      const userId = useUserStore().user.id
      const senderUserType = useUserStore().userType as TutorBotHumanSenderType
      const results = await NetworkService.createTutorBotSession({
        userId,
        sessionId,
        message,
        senderUserType,
        subjectId,
      })
      setCurrentConversation(results)
      AnalyticsService.captureEvent(EVENTS.AI_TUTOR_CREATE_CONVERSATION)
    } catch (e) {
      LoggerService.noticeError(e)
      setError('Can not create conversation')
    } finally {
      setIsFetchingConversation(false)
    }
  }

  return {
    currentConversation,
    messageIsSending,
    isFetchingConversation,
    errors,
    pendingTransferredConversationId,
    setIsFetchingConversation,
    addToCurrentConversation,
    clearErrors,
    setPendingTransferredConversationId,
    setConversation,
    resetCurrentConversation,
    sendMessage,
  }
})
