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

type TranscriptItem = {
  attendee: { externalUserId: string }
  type: 'pronunciation' | 'punctuation'
  content: string
  startTimeMs: number
  endTimeMs: number
}

type TranscriptResult = {
  resultId: string
  alternatives: {
    transcript: string
    items: TranscriptItem[]
  }[]
}

type FinalTranscriptResult = TranscriptResult & {
  endTimeMs: number
  // Set when Chime identifies the language, as it does in a translated session.
  languageCode?: string
}

// TODO: Try to reproduce.
// When Chime identifies the language, it sometimes repeats a segment's words,
// e.g. "What? What". The repeat's timings overlap the first copy's, which a
// person saying a word twice doesn't do.
export function removeRepeatedWords(
  transcript: string,
  items: TranscriptItem[]
): string {
  let previousWordEndTimeMs = -Infinity
  let keptLength = 0
  for (const item of items) {
    if (item.type === 'pronunciation') {
      if (item.startTimeMs < previousWordEndTimeMs)
        return transcript.slice(0, keptLength)
      previousWordEndTimeMs = item.endTimeMs
    }
    keptLength =
      transcript.indexOf(item.content, keptLength) + item.content.length
  }
  return transcript
}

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
    const { transcript: heard, items } = payload.alternatives[0]
    const transcript = payload.languageCode
      ? removeRepeatedWords(heard, items)
      : heard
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
