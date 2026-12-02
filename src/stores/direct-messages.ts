import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import SessionService from '@/services/SessionService'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import type { Uuid } from '@/types/shared'
import type { ChatBotMessage, UserMessage } from '@/types/sessions'

export const useDirectMessagesStore = defineStore('direct-messages', () => {
  const sessionsWithUnreadDMs = ref<string[]>([])
  const unreadDirectMessageSenderIds = ref<string[]>([])
  const activeDirectMessagePartnerId = ref<string | null>(null)
  const recapSession = ref<Record<string, any>>({})

  const hasUnreadDMs = computed(() => sessionsWithUnreadDMs.value.length > 0)
  const hasUnreadDirectMessages = computed(
    () => unreadDirectMessageSenderIds.value.length > 0
  )

  function setRecapSession(session: Record<string, any> = {}) {
    recapSession.value = session
  }

  function pushRecapMessage(message: UserMessage | ChatBotMessage) {
    recapSession.value.messages.push(message)
  }

  function setSessionsWithUnreadDMs(sessionIds: string[]) {
    sessionsWithUnreadDMs.value = sessionIds
  }

  function setUnreadDirectMessageSenderIds(senderIds: string[]) {
    unreadDirectMessageSenderIds.value = senderIds
  }

  function addUnreadDirectMessageSender(senderId: string) {
    if (unreadDirectMessageSenderIds.value.includes(senderId)) return
    unreadDirectMessageSenderIds.value = [
      ...unreadDirectMessageSenderIds.value,
      senderId,
    ]
  }

  function removeUnreadDirectMessageSender(senderId: string) {
    unreadDirectMessageSenderIds.value =
      unreadDirectMessageSenderIds.value.filter((id) => id !== senderId)
  }

  function setActiveDirectMessagePartnerId(partnerId: string | null) {
    activeDirectMessagePartnerId.value = partnerId
  }

  async function fetchRecapSessionForDms(sessionId: Uuid) {
    SessionService.getRecapSessionForDms(sessionId)
      .then((result) => {
        if (!result) throw new Error('Incomplete recap session response')
        setRecapSession(result.sessionData)
      })
      .catch((err) => {
        setRecapSession({})
        if (err.status !== 404) {
          LoggerService.noticeError(err)
        }
      })
  }

  async function fetchUnreadDMs() {
    try {
      const response = await NetworkService.checkForUnreadDMs()
      setSessionsWithUnreadDMs(response.data.sessionsWithUnreadDMs)
    } catch (err) {
      LoggerService.noticeError(err)
    }
  }

  async function fetchUnreadDirectMessages() {
    try {
      const { senderIds } = await NetworkService.getUnreadDirectMessages()
      setUnreadDirectMessageSenderIds(senderIds)
    } catch (err) {
      LoggerService.noticeError(err)
    }
  }

  return {
    sessionsWithUnreadDMs,
    unreadDirectMessageSenderIds,
    activeDirectMessagePartnerId,
    recapSession,
    hasUnreadDMs,
    hasUnreadDirectMessages,
    setRecapSession,
    pushRecapMessage,
    setSessionsWithUnreadDMs,
    setUnreadDirectMessageSenderIds,
    addUnreadDirectMessageSender,
    removeUnreadDirectMessageSender,
    setActiveDirectMessagePartnerId,
    fetchRecapSessionForDms,
    fetchUnreadDMs,
    fetchUnreadDirectMessages,
  }
})
