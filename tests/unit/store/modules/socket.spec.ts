import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { createStore } from 'vuex'
import { createPinia, setActivePinia } from 'pinia'
import { storeOptions } from '@/store'
import { socket } from '@/socket'
import router from '@/router'
import LoggerService from '@/services/LoggerService'
import AnalyticsService from '@/services/AnalyticsService'
import { useCelebrationsStore } from '@/stores/celebrations'
import { useSessionStore } from '@/stores/session'
import { useSessionOfferStore } from '@/stores/session-offer'
import {
  IMAGE_UPLOAD_EVENTS,
  PARTNER_IMAGE_UPLOAD_STATUS,
} from '@/composables/imageUploadState'
import { EVENTS } from '@/consts'

vi.mock('@/services/NetworkService')
vi.mock('@/services/PresenceService')
vi.mock('@/socket', () => ({
  socket: {
    on: vi.fn(),
    emit: vi.fn(),
    connect: vi.fn(),
    io: { on: vi.fn() },
  },
}))
vi.mock('@/router', () => ({
  default: { push: vi.fn(), currentRoute: { value: { fullPath: '/' } } },
}))
vi.mock('@/services/LoggerService', () => ({
  default: { noticeError: vi.fn(), info: vi.fn() },
}))
vi.mock('@/services/AnalyticsService', () => ({
  default: { captureEvent: vi.fn() },
}))

const fakeSocket = socket as unknown as {
  on: Mock
  emit: Mock
  connect: Mock
  io: { on: Mock }
}

type Handler = (...args: any[]) => void | Promise<void>

const getHandler = (event: string): Handler => {
  const calls = fakeSocket.on.mock.calls.filter((c) => c[0] === event)
  if (calls.length !== 1) {
    throw new Error(
      `Expected one socket handler for "${event}", found ${calls.length}`
    )
  }
  return calls[0][1]
}

const getManagerHandler = (event: string): Handler => {
  const calls = fakeSocket.io.on.mock.calls.filter((c) => c[0] === event)
  if (calls.length !== 1) {
    throw new Error(
      `Expected one manager handler for "${event}", found ${calls.length}`
    )
  }
  return calls[0][1]
}

type Setup = {
  user?: Record<string, any>
  activeDirectMessagePartnerId?: string
  liveMedia?: Record<string, any>
  botConversations?: Record<string, any>
  shownOfferSessionId?: string
}

/**
 * Every read of store state and every spy on a call into another module goes
 * through this adapter; the assertions below only use it.
 * `calls.X` lists the arguments of each call the socket module made to X.
 */
const adapter = (() => {
  let store: ReturnType<typeof createStore>
  let spies: Record<string, Mock> = {}

  // Vuex action spies receive (context, payload), so drop the context.
  const vuexCalls = (name: string) =>
    spies[name].mock.calls.map((c) => c.slice(1))
  const piniaCalls = (name: string) => spies[name].mock.calls

  return {
    build(setup: Setup = {}) {
      // Tests that call build twice must not see the first build's handlers.
      fakeSocket.on.mockClear()
      fakeSocket.io.on.mockClear()
      setActivePinia(createPinia())
      const names = [
        'updateSession',
        'addMessage',
        'fetchUnreadDMs',
        'getProgressReportOverviewSubjectStats',
        'handleIncomingSessions',
        'partnerBannedFromLiveMedia',
        'bannedFromLiveMedia',
        'handleModerationInfraction',
        'handlePotentialPartnerInfraction',
        'handlePartnerAckLiveMediaBan',
        'celebrate',
        'showOffer',
        'clearOffer',
        'onLeftQueue',
        'onJoinedQueue',
        'loadQueueStatus',
      ]
      spies = Object.fromEntries(names.map((n) => [n, vi.fn()]))

      // The module state objects are shared with the app's real store, so each
      // build deep-copies them.
      const m = Object.fromEntries(
        Object.entries(storeOptions.modules).map(
          ([name, mod]: [string, any]) => [
            name,
            typeof mod.state === 'object' && mod.state !== null
              ? { ...mod, state: JSON.parse(JSON.stringify(mod.state)) }
              : mod,
          ]
        )
      ) as typeof storeOptions.modules
      store = createStore({
        modules: {
          ...m,
          socket: m.socket,
          user: {
            ...m.user,
            state: {
              ...m.user.state,
              activeDirectMessagePartnerId:
                setup.activeDirectMessagePartnerId ?? null,
              unreadDirectMessageSenderIds: [],
              session: {
                volunteer: { id: 'volunteer-id' },
                messages: [],
              },
              user: { id: 'user-id', ...(setup.user ?? {}) },
            },
            actions: {
              ...m.user.actions,
              updateSession: spies.updateSession,
              addMessage: spies.addMessage,
              fetchUnreadDMs: spies.fetchUnreadDMs,
              getProgressReportOverviewSubjectStats:
                spies.getProgressReportOverviewSubjectStats,
            },
          },
          volunteer: {
            ...m.volunteer,
            getters: {
              ...m.volunteer.getters,
              availableSessions: () => [{ id: 'a' }, { id: 'b' }],
              exclusiveSessions: () => [{ id: 'c' }],
            },
            actions: {
              ...m.volunteer.actions,
              handleIncomingSessions: spies.handleIncomingSessions,
            },
          },
          liveMedia: {
            ...m.liveMedia,
            state: { ...m.liveMedia.state, ...(setup.liveMedia ?? {}) },
            actions: {
              ...m.liveMedia.actions,
              partnerBannedFromLiveMedia: spies.partnerBannedFromLiveMedia,
              bannedFromLiveMedia: spies.bannedFromLiveMedia,
              handleModerationInfraction: spies.handleModerationInfraction,
              handlePotentialPartnerInfraction:
                spies.handlePotentialPartnerInfraction,
              handlePartnerAckLiveMediaBan: spies.handlePartnerAckLiveMediaBan,
            },
          },
          botConversations: {
            ...m.botConversations,
            state: {
              ...m.botConversations.state,
              ...(setup.botConversations ?? {}),
            },
          },
        },
      })

      const celebrations = useCelebrationsStore()
      vi.spyOn(celebrations, 'celebrate').mockImplementation(spies.celebrate)
      const offers = useSessionOfferStore()
      vi.spyOn(offers, 'show').mockImplementation(spies.showOffer)
      vi.spyOn(offers, 'clear').mockImplementation(spies.clearOffer)
      vi.spyOn(offers, 'onLeftQueue').mockImplementation(spies.onLeftQueue)
      vi.spyOn(offers, 'onJoinedQueue').mockImplementation(spies.onJoinedQueue)
      vi.spyOn(offers, 'loadQueueStatus').mockImplementation(
        spies.loadQueueStatus
      )
      if (setup.shownOfferSessionId) {
        offers.offer = { sessionId: setup.shownOfferSessionId } as any
      }

      store.dispatch('socket/bindEvents')
    },
    state: {
      isConnected: () => (store.state as any).socket.isConnected as boolean,
      reconnectAttempts: () =>
        (store.state as any).socket.reconnectAttempts as number,
      isTyping: () => (store.state as any).socket.isTyping,
      messageData: () => (store.state as any).socket.messageData,
      socketJoinedRoom: () =>
        (store.state as any).socket.socketJoinedRoom as boolean,
      partnerImageUploadStatus: () =>
        (store.state as any).socket.partnerImageUploadStatus,
      partnerImageUploadError: () =>
        (store.state as any).socket.partnerImageUploadError,
      partnerImageUploadStatusGetter: () =>
        store.getters['socket/partnerImageUploadStatus'],
      partnerImageUploadErrorGetter: () =>
        store.getters['socket/partnerImageUploadError'],
      isPartnerOnline: () => useSessionStore().isPartnerOnline,
      unreadDirectMessageSenderIds: () =>
        (store.state as any).user.unreadDirectMessageSenderIds as string[],
      volunteerPublicProfileStats: () =>
        (store.state as any).user.session.volunteer.publicProfileStats,
      botConversationMessages: () =>
        (store.state as any).botConversations.currentConversation.messages,
    },
    actions: {
      connect: () => store.dispatch('socket/connect'),
      resetPartnerImageUploadStatus: () =>
        store.dispatch('socket/resetPartnerImageUploadStatus'),
    },
    calls: {
      get updateSession() {
        return vuexCalls('updateSession')
      },
      get addMessage() {
        return vuexCalls('addMessage')
      },
      get fetchUnreadDMs() {
        return vuexCalls('fetchUnreadDMs')
      },
      get getProgressReportOverviewSubjectStats() {
        return vuexCalls('getProgressReportOverviewSubjectStats')
      },
      get handleIncomingSessions() {
        return vuexCalls('handleIncomingSessions')
      },
      get partnerBannedFromLiveMedia() {
        return vuexCalls('partnerBannedFromLiveMedia')
      },
      get bannedFromLiveMedia() {
        return vuexCalls('bannedFromLiveMedia')
      },
      get handleModerationInfraction() {
        return vuexCalls('handleModerationInfraction')
      },
      get handlePotentialPartnerInfraction() {
        return vuexCalls('handlePotentialPartnerInfraction')
      },
      get handlePartnerAckLiveMediaBan() {
        return vuexCalls('handlePartnerAckLiveMediaBan')
      },
      get celebrate() {
        return piniaCalls('celebrate')
      },
      get showOffer() {
        return piniaCalls('showOffer')
      },
      get clearOffer() {
        return piniaCalls('clearOffer')
      },
      get onLeftQueue() {
        return piniaCalls('onLeftQueue')
      },
      get onJoinedQueue() {
        return piniaCalls('onJoinedQueue')
      },
      get loadQueueStatus() {
        return piniaCalls('loadQueueStatus')
      },
    },
  }
})()

const visibility = () => ({ pageVisibility: document.visibilityState })

describe('Socket store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('connection lifecycle', () => {
    it('connect marks connected and reports client_connect with page visibility', async () => {
      adapter.build()
      await getHandler('connect')()
      expect(adapter.state.isConnected()).toBe(true)
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_connect', {
        metadata: visibility(),
      })
    })

    it('disconnect marks disconnected, reports client_disconnect, and logs the error', async () => {
      adapter.build({ user: { userType: 'volunteer' } })
      await getHandler('connect')()
      await getHandler('disconnect')('transport close')
      expect(adapter.state.isConnected()).toBe(false)
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_disconnect', {
        reason: 'transport close',
        metadata: visibility(),
      })
      expect(LoggerService.noticeError).toHaveBeenCalledWith(
        expect.any(Error),
        { userType: 'volunteer', userId: 'user-id', reason: 'transport close' }
      )
      expect(fakeSocket.connect).not.toHaveBeenCalled()
    })

    it('disconnect from a manual client disconnect is reported but not logged', async () => {
      adapter.build()
      await getHandler('connect')()
      await getHandler('disconnect')('io client disconnect')
      expect(adapter.state.isConnected()).toBe(false)
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_disconnect', {
        reason: 'io client disconnect',
        metadata: visibility(),
      })
      expect(LoggerService.noticeError).not.toHaveBeenCalled()
      expect(fakeSocket.connect).not.toHaveBeenCalled()
    })

    it('disconnect initiated by the server reconnects manually', async () => {
      adapter.build()
      await getHandler('disconnect')('io server disconnect')
      expect(LoggerService.noticeError).toHaveBeenCalled()
      expect(fakeSocket.connect).toHaveBeenCalled()
    })

    it.each([
      ['connect_error', getHandler, 'client_connect_error'],
      ['error', getManagerHandler, 'client_error'],
      ['reconnect_error', getManagerHandler, 'client_reconnect_error'],
    ])(
      '%s marks disconnected, reports, and logs non-exempt errors',
      async (event, get, reported) => {
        adapter.build()
        await getHandler('connect')()
        const error = new Error('boom')
        get(event)(error)
        expect(adapter.state.isConnected()).toBe(false)
        expect(fakeSocket.emit).toHaveBeenCalledWith(reported, {
          error,
          metadata: visibility(),
        })
        expect(LoggerService.noticeError).toHaveBeenCalledWith(error)
      }
    )

    it.each([
      ['connect_error', getHandler],
      ['error', getManagerHandler],
      ['reconnect_error', getManagerHandler],
    ])('%s does not log exempt transport errors', (event, get) => {
      adapter.build()
      get(event)(new Error('xhr poll error'))
      get(event)(new Error('websocket error'))
      expect(LoggerService.noticeError).not.toHaveBeenCalled()
    })

    it('reconnect_attempt marks disconnected and counts attempts', async () => {
      adapter.build()
      await getHandler('connect')()
      getManagerHandler('reconnect_attempt')()
      getManagerHandler('reconnect_attempt')()
      expect(adapter.state.isConnected()).toBe(false)
      expect(adapter.state.reconnectAttempts()).toBe(2)
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_reconnect_attempt')
    })

    it('reconnect reports, leaves isConnected false, and reloads the queue for volunteers', async () => {
      adapter.build({ user: { userType: 'volunteer' } })
      await getHandler('connect')()
      getManagerHandler('reconnect')()
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_reconnect')
      expect(adapter.state.isConnected()).toBe(false)
      expect(adapter.calls.loadQueueStatus).toEqual([[]])
    })

    it('reconnect does not reload the queue for students', () => {
      adapter.build({ user: { userType: 'student' } })
      getManagerHandler('reconnect')()
      expect(adapter.calls.loadQueueStatus).toEqual([])
    })

    it('reconnect_failed reports', () => {
      adapter.build()
      getManagerHandler('reconnect_failed')()
      expect(fakeSocket.emit).toHaveBeenCalledWith('client_reconnect_failed')
    })

    it('redirect logs and sends the user to the dashboard', () => {
      adapter.build()
      const error = new Error('unauthorized')
      getHandler('redirect')(error)
      expect(LoggerService.noticeError).toHaveBeenCalledWith(error)
      expect(router.push).toHaveBeenCalledWith('/')
    })

    it('the connect action connects the socket', async () => {
      adapter.build()
      await adapter.actions.connect()
      expect(fakeSocket.connect).toHaveBeenCalled()
    })
  })

  describe('session events', () => {
    it('session-change forwards session data to user/updateSession', () => {
      adapter.build()
      const sessionData = { id: 'session-id', endedAt: null }
      getHandler('session-change')(sessionData)
      expect(adapter.calls.updateSession).toEqual([[sessionData]])
    })

    it('sessions routes incoming sessions to volunteers', async () => {
      adapter.build({ user: { userType: 'volunteer' } })
      const sessions = [{ id: 'a' }, { id: 'b' }]
      await getHandler('sessions')(sessions)
      expect(adapter.calls.handleIncomingSessions).toEqual([
        [{ context: { $router: router }, sessions }],
      ])
    })

    it('sessions is ignored for students', async () => {
      adapter.build({ user: { userType: 'student' } })
      await getHandler('sessions')([{ id: 'a' }])
      expect(adapter.calls.handleIncomingSessions).toEqual([])
    })

    it('is-typing and not-typing store the typing payload', () => {
      adapter.build()
      getHandler('is-typing')({ sessionId: 's1' })
      expect(adapter.state.isTyping()).toEqual({
        sessionId: 's1',
        isTyping: true,
      })
      getHandler('not-typing')({ sessionId: 's1' })
      expect(adapter.state.isTyping()).toEqual({
        sessionId: 's1',
        isTyping: false,
      })
    })

    it('messageSend stores message data and forwards to user/addMessage', () => {
      adapter.build()
      const data = { contents: 'hi', user: 'user-id' }
      getHandler('messageSend')(data)
      expect(adapter.state.messageData()).toEqual(data)
      expect(adapter.calls.addMessage).toEqual([[data]])
    })

    it('partner online status updates the session and clears typing when offline', () => {
      adapter.build()
      getHandler('sessions/partner:in-session')(true)
      expect(adapter.state.isPartnerOnline()).toBe(true)
      getHandler('is-typing')({ sessionId: 's1' })
      getHandler('sessions/partner:in-session')(true)
      expect(adapter.state.isTyping()).toEqual({
        sessionId: 's1',
        isTyping: true,
      })
      getHandler('sessions/partner:in-session')(false)
      expect(adapter.state.isPartnerOnline()).toBe(false)
      expect(adapter.state.isTyping()).toBe(false)
    })

    it('recap room join results toggle socketJoinedRoom', () => {
      adapter.build()
      getHandler('sessions/recap:joined')()
      expect(adapter.state.socketJoinedRoom()).toBe(true)
      const error = new Error('join failed')
      getHandler('sessions/recap:joined-failed')(error)
      expect(adapter.state.socketJoinedRoom()).toBe(false)
      expect(LoggerService.noticeError).toHaveBeenCalledWith(error)
    })

    it('partner public profile stats land on the session volunteer', () => {
      adapter.build()
      const stats = { numSessionsTutored: 4 }
      getHandler('sessions/partner:public-profile-stats-updated')(stats)
      expect(adapter.state.volunteerPublicProfileStats()).toEqual(stats)
    })
  })

  describe('session offer events', () => {
    const offer = { sessionId: 'offer-1' }

    it('session-offer is shown to volunteers only', () => {
      adapter.build({ user: { userType: 'volunteer' } })
      getHandler('session-offer')(offer)
      expect(adapter.calls.showOffer).toEqual([[offer]])

      adapter.build({ user: { userType: 'student' } })
      getHandler('session-offer')(offer)
      expect(adapter.calls.showOffer).toEqual([])
    })

    it('a withdrawn offer that is on screen is reported and cleared', () => {
      adapter.build({ shownOfferSessionId: 'offer-1' })
      getHandler('session-offer:closed')({
        sessionId: 'offer-1',
        outcome: 'withdrawn-by-student',
      })
      expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
        EVENTS.OFFERS_OFFER_WITHDRAWN,
        {
          sessionId: 'offer-1',
          countOfAvailableSessionsInList: 2,
          countOfExclusiveSessionsInList: 1,
        }
      )
      expect(adapter.calls.clearOffer).toEqual([['offer-1']])
    })

    it.each([
      ['another outcome', 'offer-1', 'expired'],
      ['an offer that is not on screen', 'other', 'withdrawn-by-student'],
    ])('closing %s is cleared without analytics', (_, shown, outcome) => {
      adapter.build({ shownOfferSessionId: shown })
      getHandler('session-offer:closed')({ sessionId: 'offer-1', outcome })
      expect(AnalyticsService.captureEvent).not.toHaveBeenCalled()
      expect(adapter.calls.clearOffer).toEqual([['offer-1']])
    })

    it('queue:left reports the reason', () => {
      adapter.build()
      getHandler('queue:left')({ reason: 'session-started' })
      expect(adapter.calls.onLeftQueue).toEqual([['session-started']])
    })

    it.each(['queue:joined', 'queue:rejoinedAfterSession'])(
      '%s records the join time',
      (event) => {
        adapter.build()
        getHandler(event)({ joinedAt: '2026-01-02T03:04:05.000Z' })
        expect(adapter.calls.onJoinedQueue).toEqual([
          [new Date('2026-01-02T03:04:05.000Z')],
        ])
      }
    )
  })

  describe('user events', () => {
    it.each([
      ['student', 1],
      ['volunteer', 0],
    ])(
      'celebrate triggers the celebration; a %s captures the event %i times',
      (userType, captured) => {
        adapter.build({ user: { userType } })
        getHandler('celebrate')({ duration: 5 })
        expect(adapter.calls.celebrate).toEqual([[5]])
        expect(AnalyticsService.captureEvent).toHaveBeenCalledTimes(captured)
        if (captured) {
          expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
            EVENTS.USER_RECEIVED_CELEBRATION
          )
        }
      }
    )

    it('dm:received refetches unread DMs', () => {
      adapter.build()
      getHandler('dm:received')()
      expect(adapter.calls.fetchUnreadDMs).toHaveLength(1)
    })

    it('direct-message:new marks another sender unread once', () => {
      adapter.build()
      getHandler('direct-message:new')({ senderId: 'sender-1' })
      getHandler('direct-message:new')({ senderId: 'sender-1' })
      expect(adapter.state.unreadDirectMessageSenderIds()).toEqual(['sender-1'])
    })

    it.each([
      ['the user themself', 'user-id', undefined],
      ['the open chat partner', 'partner-id', 'partner-id'],
    ])(
      'direct-message:new from %s is not marked unread',
      (_, senderId, open) => {
        adapter.build({ activeDirectMessagePartnerId: open })
        getHandler('direct-message:new')({ senderId })
        expect(adapter.state.unreadDirectMessageSenderIds()).toEqual([])
      }
    )

    it('a completed progress report refetches overview subject stats', () => {
      adapter.build()
      getHandler('progress-report:processed:overview')({
        report: { status: 'complete' },
      })
      expect(adapter.calls.getProgressReportOverviewSubjectStats).toHaveLength(
        1
      )
    })

    it('an unfinished progress report does not refetch stats', () => {
      adapter.build()
      getHandler('progress-report:processed:overview')({
        report: { status: 'processing' },
      })
      getHandler('progress-report:processed:overview')({})
      expect(adapter.calls.getProgressReportOverviewSubjectStats).toEqual([])
    })
  })

  describe('tutor bot events', () => {
    const open = () => ({
      currentConversation: {
        conversationId: 'convo-1',
        messages: [{ message: 'first' }],
      },
    })

    it('appends messages for the currently open conversation', () => {
      adapter.build({ botConversations: open() })
      const data = { tutorBotConversationId: 'convo-1', message: 'second' }
      getHandler('tutorBotConversationMessage')(data)
      expect(adapter.state.botConversationMessages()).toEqual([
        { message: 'first' },
        data,
      ])
    })

    it('ignores messages for other conversations', () => {
      adapter.build({ botConversations: open() })
      getHandler('tutorBotConversationMessage')({
        tutorBotConversationId: 'convo-2',
        message: 'other',
      })
      expect(adapter.state.botConversationMessages()).toEqual([
        { message: 'first' },
      ])
    })
  })

  describe('live media events', () => {
    it('ban events are forwarded to the liveMedia store', () => {
      adapter.build()
      getHandler('sessions:partner-banned-from-live-media')()
      expect(adapter.calls.partnerBannedFromLiveMedia).toHaveLength(1)
      getHandler('sessions:banned-from-live-media')()
      expect(adapter.calls.bannedFromLiveMedia).toHaveLength(1)
    })

    it('moderation infractions are forwarded with their payloads', () => {
      adapter.build()
      const infraction = { reason: 'profanity' }
      getHandler('moderation-infraction')(infraction)
      expect(adapter.calls.handleModerationInfraction).toEqual([[infraction]])
      const potential = { reason: 'maybe' }
      getHandler('potentialPartnerModerationInfraction')(potential)
      expect(LoggerService.info).toHaveBeenCalledWith(
        'received potentialPartnerModerationInfraction event',
        potential
      )
      expect(adapter.calls.handlePotentialPartnerInfraction).toEqual([
        [potential],
      ])
      const ack = { banType: 'live_media' }
      getHandler('partnerAckLiveMediaBan')(ack)
      expect(adapter.calls.handlePartnerAckLiveMediaBan).toEqual([[ack]])
    })

    it('partnerJoinedLiveMedia notifies the screen share actor when one exists', () => {
      const send = vi.fn()
      adapter.build({ liveMedia: { screenShareActor: { send } } })
      getHandler('partnerJoinedLiveMedia')()
      expect(send).toHaveBeenCalledWith({ type: 'partner_shared_screen' })
    })

    it('partnerJoinedLiveMedia is a no-op without a screen share actor', () => {
      adapter.build()
      expect(() => getHandler('partnerJoinedLiveMedia')()).not.toThrow()
    })
  })

  describe('partner image upload events', () => {
    it('tracks the partner starting an upload', () => {
      adapter.build()
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_UPLOADING_IMAGE)()
      expect(adapter.state.partnerImageUploadStatus()).toBe(
        PARTNER_IMAGE_UPLOAD_STATUS.PARTNER_UPLOADING
      )
    })

    it('records moderation failures', () => {
      adapter.build()
      const moderationFailures = { minors: ['face'] }
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED)({
        moderationFailures,
        uploadError: undefined,
      })
      expect(adapter.state.partnerImageUploadStatus()).toBe(
        PARTNER_IMAGE_UPLOAD_STATUS.MODERATION_FAILURE
      )
      expect(adapter.state.partnerImageUploadError()).toEqual(
        moderationFailures
      )
    })

    it('records general upload errors', () => {
      adapter.build()
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED)({
        moderationFailures: undefined,
        uploadError: 'network blew up',
      })
      expect(adapter.state.partnerImageUploadStatus()).toBe(
        PARTNER_IMAGE_UPLOAD_STATUS.GENERAL_ERROR
      )
      expect(adapter.state.partnerImageUploadError()).toBe('network blew up')
    })

    it('ignores a failure event with neither error kind', () => {
      adapter.build()
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED)({
        moderationFailures: undefined,
        uploadError: undefined,
      })
      expect(adapter.state.partnerImageUploadStatus()).toBeNull()
      expect(adapter.state.partnerImageUploadError()).toBeNull()
    })

    it('records upload success', () => {
      adapter.build()
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_SUCCESS)()
      expect(adapter.state.partnerImageUploadStatus()).toBe(
        PARTNER_IMAGE_UPLOAD_STATUS.SUCCESS
      )
    })

    it('resetPartnerImageUploadStatus clears status and error', async () => {
      adapter.build()
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED)({
        moderationFailures: undefined,
        uploadError: 'network blew up',
      })
      await adapter.actions.resetPartnerImageUploadStatus()
      expect(adapter.state.partnerImageUploadStatus()).toBeNull()
      expect(adapter.state.partnerImageUploadError()).toBeNull()
    })

    it('exposes upload status and error through getters', () => {
      adapter.build()
      const moderationFailures = { minors: ['face'] }
      getHandler(IMAGE_UPLOAD_EVENTS.PARTNER_IMAGE_UPLOAD_FAILED)({
        moderationFailures,
        uploadError: undefined,
      })
      expect(adapter.state.partnerImageUploadStatusGetter()).toBe(
        PARTNER_IMAGE_UPLOAD_STATUS.MODERATION_FAILURE
      )
      expect(adapter.state.partnerImageUploadErrorGetter()).toEqual(
        moderationFailures
      )
    })
  })
})
