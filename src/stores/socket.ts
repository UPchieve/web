import { ref } from 'vue'
import { defineStore } from 'pinia'
import router from '@/router'
import { socket } from '@/socket'
import { useUserStore } from '@/stores/user'
import type {
  CheckIn,
  SessionOffer,
  SessionOfferClosed,
  SessionTranslation,
  UserMessage,
} from '@/types/sessions'
import type {
  CurrentSessionPublic,
  VolunteerPublicProfileStatsPublic,
} from '@upchieve/api-contracts/sessions'
import type { NewDirectMessageEvent } from '@/types/direct-messages'
import type { TutorBotMessagePublic } from '@upchieve/api-contracts/tutor-bot'
import LoggerService from '@/services/LoggerService'
import {
  IMAGE_UPLOAD_EVENTS,
  PARTNER_IMAGE_UPLOAD_STATUS,
} from '@/composables/imageUploadState'
import AnalyticsService from '@/services/AnalyticsService'
import { useCelebrationsStore } from '@/stores/celebrations'
import { useSessionStore } from '@/stores/session'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import { useLiveMediaStore } from '@/stores/live-media'
import type { ModerationInfraction } from '@/stores/live-media'
import type { Session } from '@/services/SessionService'
import { useBotConversationsStore } from '@/stores/bot-conversations'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionOfferStore } from '@/stores/session-offer'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useProgressReportsStore } from '@/stores/progress-reports'
import { EVENTS } from '@/consts'
import type { LeaveQueueReason } from '@/stores/session-offer'

/**
 * These errors handled internally and shouldn't be forwarded to our logger.
 */
function isExemptSocketError(error: { message: string }) {
  return (
    error.message === 'xhr poll error' || error.message === 'websocket error'
  )
}

type TypingStatus = { sessionId: string; isTyping: boolean }

export const useSocketStore = defineStore('socket', () => {
  const isConnected = ref(false)
  // The partner going offline resets this to false rather than a TypingStatus.
  const isTyping = ref<TypingStatus | false>(false)
  const messageData = ref<UserMessage | Record<string, never>>({})
  const partnerSpeakingActivity = ref<{
    sessionId: string
    userId: string
    isSpeaking: boolean
  } | null>(null)
  const socketJoinedRoom = ref(false)
  const partnerImageUploadStatus = ref<string | null>(null)
  const partnerImageUploadError = ref<object | string | null>(null)

  function bindEvents() {
    socket.on('connect', async () => {
      isConnected.value = true
      socket.emit('client_connect', {
        metadata: {
          pageVisibility: document.visibilityState,
        },
      })
    })

    // Check out documentation to see the different
    // socket disconnect reasons:
    // https://socket.io/docs/v2/client-api/#event-disconnect
    socket.on('disconnect', async (reason: string) => {
      isConnected.value = false
      socket.emit('client_disconnect', {
        reason,
        metadata: {
          pageVisibility: document.visibilityState,
        },
      })

      // Ignore logging errors for when we make manual disconnects, e.g logging out.
      if (reason === 'io client disconnect') return

      const userType = useUserStore().userType
      const err = new Error(`Socket.io disconnected.`)
      LoggerService.noticeError(err, {
        userType,
        userId: useUserStore().user?.id,
        reason,
      })

      if (reason === 'io server disconnect') {
        // The disconnection was initiated by the server, you need to reconnect manually.
        socket.connect()
      }
    })

    socket.on('connect_error', (error: Error) => {
      isConnected.value = false
      socket.emit('client_connect_error', {
        error,
        metadata: {
          pageVisibility: document.visibilityState,
        },
      })

      if (isExemptSocketError(error)) return
      LoggerService.noticeError(error)
    })

    socket.io.on('error', (error: Error) => {
      isConnected.value = false
      socket.emit('client_error', {
        error,
        metadata: {
          pageVisibility: document.visibilityState,
        },
      })

      if (isExemptSocketError(error)) return
      LoggerService.noticeError(error)
    })

    socket.io.on('reconnect_error', (error: Error) => {
      isConnected.value = false
      socket.emit('client_reconnect_error', {
        error,
        metadata: {
          pageVisibility: document.visibilityState,
        },
      })

      if (isExemptSocketError(error)) return
      LoggerService.noticeError(error)
    })

    socket.io.on('reconnect', () => {
      socket.emit('client_reconnect')
      isConnected.value = false
      // we may have missed a `queue:left` event while disconnected
      if (useUserStore().isVolunteer) useSessionOfferStore().loadQueueStatus()
    })

    socket.io.on('reconnect_failed', () => {
      socket.emit('client_reconnect_failed')
    })

    socket.io.on('reconnect_attempt', () => {
      isConnected.value = false
      socket.emit('client_reconnect_attempt')
    })

    // Emitted as unauthorized access.
    socket.on('redirect', (error?: Error) => {
      LoggerService.noticeError(
        error ?? `Redirected from ${router.currentRoute} to the dashboard`
      )
      router.push('/')
    })

    socket.on('session-change', (sessionData: CurrentSessionPublic) => {
      useSessionStore().updateSession(sessionData)
    })

    socket.on('session-offer', (offer: SessionOffer) => {
      if (useUserStore().isVolunteer) {
        useSessionOfferStore().show(offer)
      }
    })

    socket.on(
      'session-offer:closed',
      ({ sessionId, outcome }: SessionOfferClosed) => {
        const isShownOffer =
          useSessionOfferStore().offer?.sessionId === sessionId
        if (isShownOffer && outcome === 'withdrawn-by-student') {
          AnalyticsService.captureEvent(EVENTS.OFFERS_OFFER_WITHDRAWN, {
            sessionId,
            countOfAvailableSessionsInList:
              useVolunteerStore().availableSessions.length,
            countOfExclusiveSessionsInList:
              useVolunteerStore().exclusiveSessions.length,
          })
        }
        useSessionOfferStore().clear(sessionId)
      }
    )

    socket.on('sessions', async (sessions: Session[]) => {
      if (useUserStore().isVolunteer) {
        useVolunteerStore().handleIncomingSessions({
          context: { $router: router },
          sessions,
        })
      }
    })

    socket.on('is-typing', (data: { sessionId: string }) => {
      isTyping.value = { sessionId: data.sessionId, isTyping: true }
    })

    socket.on('not-typing', (data: { sessionId: string }) => {
      isTyping.value = { sessionId: data.sessionId, isTyping: false }
    })

    socket.on(
      'session:partner-speaking',
      (data: { sessionId: string; userId: string; isSpeaking: boolean }) => {
        partnerSpeakingActivity.value = data
      }
    )

    socket.on('celebrate', (data: { duration: number }) => {
      useCelebrationsStore().celebrate(data.duration)
      if (useUserStore().isStudent) {
        AnalyticsService.captureEvent(EVENTS.USER_RECEIVED_CELEBRATION)
      }
    })

    socket.on('messageSend', (data: UserMessage) => {
      messageData.value = data
      useSessionStore().addMessage(data)
    })

    socket.on('sessionTranslation', (data: SessionTranslation) => {
      useSessionTranslationsStore().addTranslation(data)
    })

    socket.on('tutorBotConversationMessage', (data: TutorBotMessagePublic) => {
      const botStore = useBotConversationsStore()
      if (
        'conversationId' in botStore.currentConversation &&
        data.tutorBotConversationId ===
          botStore.currentConversation.conversationId
      ) {
        botStore.addToCurrentConversation(data)
      }
    })

    socket.on('queue:left', ({ reason }: { reason: LeaveQueueReason }) => {
      useSessionOfferStore().onLeftQueue(reason)
    })

    socket.on('queue:check-in', (checkIn: CheckIn) => {
      if (!useUserStore().isVolunteer) return
      useSessionOfferStore().showCheckIn(checkIn)
    })

    socket.on('queue:checked-in', () => {
      useSessionOfferStore().clearCheckIn()
    })

    // @TODO: Delete me once high-line is deployed and listening for queue:joined instead
    socket.on(
      'queue:rejoinedAfterSession',
      ({ joinedAt }: { joinedAt: Date }) => {
        useSessionOfferStore().onJoinedQueue(new Date(joinedAt))
      }
    )

    socket.on('queue:joined', ({ joinedAt }: { joinedAt: Date }) => {
      useSessionOfferStore().onJoinedQueue(new Date(joinedAt))
    })

    socket.on('dm:received', () => {
      useDirectMessagesStore().fetchUnreadDMs()
    })

    // Mark the sender as unread when someone else messages us, unless their
    // chat is already open. Updating locally instead of refetching avoids an
    // older response bringing the unread dot back after the chat marks it seen.
    socket.on('direct-message:new', (data: NewDirectMessageEvent) => {
      const directMessages = useDirectMessagesStore()
      const userStore = useUserStore()
      if (data.senderId === userStore.user?.id) return
      if (data.senderRole === userStore.userType) return
      if (data.senderId === directMessages.activeDirectMessagePartnerId) return
      directMessages.addUnreadDirectMessageSender(data.senderId)
    })

    socket.on('sessions/recap:joined', () => {
      socketJoinedRoom.value = true
    })

    socket.on('sessions/recap:joined-failed', (error: unknown) => {
      LoggerService.noticeError(error)
      socketJoinedRoom.value = false
    })

    socket.on(
      'progress-report:processed:overview',
      (data: { report?: { status?: string } }) => {
        if (data.report && data.report.status === 'complete')
          useProgressReportsStore().getProgressReportOverviewSubjectStats()
      }
    )

    socket.on('sessions/partner:in-session', (isOnline: boolean) => {
      useSessionStore().onlineStatusForPartner(isOnline)
      if (!isOnline) isTyping.value = false
    })

    socket.on(
      'sessions/partner:public-profile-stats-updated',
      (publicProfileStats: VolunteerPublicProfileStatsPublic) => {
        useSessionStore().setSessionVolunteerSharedInfo(publicProfileStats)
      }
    )

    socket.on('sessions:partner-banned-from-live-media', () => {
      useLiveMediaStore().partnerBannedFromLiveMedia()
    })

    socket.on('sessions:banned-from-live-media', () => {
      useLiveMediaStore().bannedFromLiveMedia()
    })

    socket.on('moderation-infraction', (data: ModerationInfraction) => {
      useLiveMediaStore().handleModerationInfraction(data)
    })

    socket.on('potentialPartnerModerationInfraction', (data: object) => {
      LoggerService.info(
        'received potentialPartnerModerationInfraction event',
        data
      )
      useLiveMediaStore().handlePotentialPartnerInfraction(data)
    })

    socket.on('partnerAckLiveMediaBan', (data: { isBanned: boolean }) => {
      useLiveMediaStore().handlePartnerAckLiveMediaBan(data)
    })

    socket.on(IMAGE_UPLOAD_EVENTS.PARTNER_UPLOADING_IMAGE, () => {
      partnerImageUploadStatus.value =
        PARTNER_IMAGE_UPLOAD_STATUS.PARTNER_UPLOADING
    })

    socket.on(
      IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED,
      ({
        moderationFailures,
        uploadError,
      }: {
        moderationFailures: object | undefined
        uploadError: string | undefined
      }) => {
        if (moderationFailures) {
          partnerImageUploadError.value = moderationFailures
          partnerImageUploadStatus.value =
            PARTNER_IMAGE_UPLOAD_STATUS.MODERATION_FAILURE
        } else if (uploadError) {
          partnerImageUploadError.value = uploadError
          partnerImageUploadStatus.value =
            PARTNER_IMAGE_UPLOAD_STATUS.GENERAL_ERROR
        }
      }
    )

    socket.on(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_SUCCESS, () => {
      partnerImageUploadStatus.value = PARTNER_IMAGE_UPLOAD_STATUS.SUCCESS
    })

    socket.on('partnerJoinedLiveMedia', () => {
      useLiveMediaStore().screenShareActor?.send({
        type: 'partner_shared_screen',
      })
    })
  }

  function connect() {
    socket.connect()
  }

  function resetPartnerImageUploadStatus() {
    partnerImageUploadStatus.value = null
    partnerImageUploadError.value = null
  }

  return {
    isConnected,
    isTyping,
    messageData,
    partnerSpeakingActivity,
    socketJoinedRoom,
    partnerImageUploadStatus,
    partnerImageUploadError,
    bindEvents,
    connect,
    resetPartnerImageUploadStatus,
  }
})
