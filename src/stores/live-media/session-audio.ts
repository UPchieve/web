import { ref } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import { socket } from '@/socket'
import { useSessionStore } from '@/stores/session'
import type { PendingMessage } from '@/types/sessions'

export type CaptionMessage = {
  text: string
  msgId: string
  userType: string
  user: string
}

export type DisplayCallStatus = {
  type?: string
  icon?: unknown
  main: string
  secondary: string
  fadeOutAfterMs?: number
}

type TranscriptResult = {
  resultId: string
  alternatives: {
    transcript: string
    items: {
      attendee: { externalUserId: string }
      type: 'pronunciation' | 'punctuation'
    }[]
  }[]
}

type FinalTranscriptResult = TranscriptResult & { endTimeMs: number }

export const useSessionAudioStore = defineStore('session-audio', () => {
  const displayCallStatus = ref<DisplayCallStatus | null>(null)
  const everShownDisplayCallStatus = ref(false)
  const myInProgressCaptionMessage = ref<CaptionMessage | null>(null)
  const partnerInProgressCaptionMessage = ref<CaptionMessage | null>(null)
  const currentMessageId = ref<string | null>(null)
  const partnerCurrentMessageId = ref<string | null>(null)

  function resetSessionAudio() {
    myInProgressCaptionMessage.value = null
    partnerInProgressCaptionMessage.value = null
    currentMessageId.value = null
    partnerCurrentMessageId.value = null
    displayCallStatus.value = null
    everShownDisplayCallStatus.value = false
  }

  function inProgressCaptionMessage(payload: TranscriptResult) {
    const { transcript, items } = payload.alternatives[0]
    const userId = items[0].attendee.externalUserId
    const isPartnerMessage = userId !== useUserStore().user.id
    const userType: string = useUserStore().userType
    if (isPartnerMessage) {
      partnerInProgressCaptionMessage.value = {
        text: transcript,
        msgId: payload.resultId,
        userType: userType === 'student' ? 'volunteer' : 'student',
        user: userId,
      }
      partnerCurrentMessageId.value = payload.resultId
    } else {
      myInProgressCaptionMessage.value = {
        text: transcript,
        msgId: payload.resultId,
        userType,
        user: userId,
      }
      currentMessageId.value = payload.resultId
    }
  }

  async function setCaptionMessage(payload: FinalTranscriptResult) {
    const { transcript, items } = payload.alternatives[0]
    const userId = items[0].attendee.externalUserId
    const { user } = useUserStore()
    const isPartnerMessage = userId !== user.id
    if (isPartnerMessage) {
      partnerCurrentMessageId.value = payload.resultId
      useSessionStore().addPendingMessage({
        contents: transcript,
        type: 'audio-transcription',
        user: userId,
        userType: user.type === 'student' ? 'volunteer' : 'student',
        msgId: payload.resultId,
      } as PendingMessage)
      partnerInProgressCaptionMessage.value = null
    } else {
      currentMessageId.value = payload.resultId
      useSessionStore().addPendingMessage({
        contents: transcript,
        type: 'audio-transcription',
        user: userId,
        userType: user.userType,
        msgId: payload.resultId,
      } as PendingMessage)
      socket.emit('message', {
        sessionId: useSessionStore().session.id,
        // `userIdentity` doesn't come back in this payload :/
        // co-op displayName as our userId
        user: { id: userId, _id: userId },
        message: transcript,
        source: '',
        type: 'audio-transcription',
        saidAt: new Date(payload.endTimeMs).toISOString(),
        msgId: payload.resultId,
      })
      myInProgressCaptionMessage.value = null
    }
  }

  function dismissDisplayCallStatus(args: { afterMs?: number } = {}) {
    const dismiss = () => {
      displayCallStatus.value = null
    }
    if (args?.afterMs) {
      setTimeout(dismiss, args.afterMs)
    } else {
      everShownDisplayCallStatus.value = true
      dismiss()
    }
  }

  function setDisplayCallStatus(status: DisplayCallStatus | null) {
    displayCallStatus.value = status
    if (status?.fadeOutAfterMs) {
      dismissDisplayCallStatus({ afterMs: status.fadeOutAfterMs })
    }
  }

  return {
    displayCallStatus,
    everShownDisplayCallStatus,
    myInProgressCaptionMessage,
    partnerInProgressCaptionMessage,
    currentMessageId,
    partnerCurrentMessageId,
    resetSessionAudio,
    inProgressCaptionMessage,
    setCaptionMessage,
    dismissDisplayCallStatus,
    setDisplayCallStatus,
  }
})
