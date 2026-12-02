import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUserStore } from '@/stores/user'
import SessionService from '@/services/SessionService'
import LoggerService from '@/services/LoggerService'
import { useNotificationsStore } from '@/stores/notifications'
import { useDirectMessagesStore } from '@/stores/direct-messages'
import { useSessionStore, type SessionState } from '@/stores/session'

const MINUTE_MS = 60_000

describe('`session` store', () => {
  const now = new Date('2026-01-15T12:00:00.000Z')
  const minutesAgo = (minutes: number) =>
    new Date(now.getTime() - minutes * MINUTE_MS)

  let store: ReturnType<typeof useSessionStore>

  const setLatestSession = (session: Record<string, any>) => {
    store.setLatestSession(session as any)
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    store = useSessionStore()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  describe('initial state', () => {
    it('starts with every field at its default', () => {
      expect(store.isPartnerOnline).toBe(false)
      expect(store.latestSession).toBeUndefined()
      expect(store.cooldownMinutes).toBe(0)
      expect(store.journeySessionData).toBeUndefined()
      expect(store.zwibbler).toBeNull()
    })
  })

  describe('hasCooldown', () => {
    it.each([
      [0, false],
      [1, true],
      [5, true],
      [-1, false],
    ])('cooldownMinutes %i -> %s', (cooldownMinutes, expected) => {
      store.cooldownMinutes = cooldownMinutes
      expect(store.hasCooldown).toBe(expected)
    })

    it('follows later changes to cooldownMinutes', () => {
      expect(store.hasCooldown).toBe(false)
      store.cooldownMinutes = 2
      expect(store.hasCooldown).toBe(true)
      store.cooldownMinutes = 0
      expect(store.hasCooldown).toBe(false)
    })
  })

  describe('onlineStatusForPartner', () => {
    it('records whether the partner is online', () => {
      store.onlineStatusForPartner(true)
      expect(store.isPartnerOnline).toBe(true)
      store.onlineStatusForPartner(false)
      expect(store.isPartnerOnline).toBe(false)
    })
  })

  describe('cooldown calculation (via startCooldownInterval)', () => {
    const ended = (overrides: Record<string, any>) => ({
      endedAt: now,
      endedByUserId: 'student-id',
      ...overrides,
    })

    const cooldownAfterStart = () => {
      store.startCooldownInterval()
      return store.cooldownMinutes
    }

    it('is 0 when there is no latest session', () => {
      expect(cooldownAfterStart()).toBe(0)
    })

    it('is 0 for an empty latest session', () => {
      setLatestSession({})
      expect(cooldownAfterStart()).toBe(0)
    })

    it('is 0 while the latest session is still ongoing', () => {
      setLatestSession({ createdAt: minutesAgo(1), endedAt: null })
      expect(cooldownAfterStart()).toBe(0)
    })

    it('is 0 when the volunteer ended the session', () => {
      setLatestSession(
        ended({
          createdAt: minutesAgo(1),
          volunteerId: 'volunteer-id',
          endedByUserId: 'volunteer-id',
        })
      )
      expect(cooldownAfterStart()).toBe(0)
    })

    it('applies the cooldown when a matched student ended the session', () => {
      setLatestSession(
        ended({
          createdAt: minutesAgo(1),
          volunteerId: 'volunteer-id',
          endedByUserId: 'student-id',
        })
      )
      expect(cooldownAfterStart()).toBe(4)
    })

    it('applies the cooldown when the ender or volunteer is unknown', () => {
      setLatestSession(
        ended({ createdAt: minutesAgo(1), endedByUserId: undefined })
      )
      expect(cooldownAfterStart()).toBe(4)
    })

    it.each([
      [0, 5],
      [1, 4],
      [2.5, 3],
      [3.5, 2],
      [4, 1],
      [4.99, 1],
      [5, 0],
      [6, 0],
      [60, 0],
    ])(
      'a session started %d minutes ago gives %d minute(s) of cooldown',
      (startedMinutesAgo, expected) => {
        setLatestSession(ended({ createdAt: minutesAgo(startedMinutesAgo) }))
        expect(cooldownAfterStart()).toBe(expected)
      }
    )

    it('measures from when the session started, not when it ended', () => {
      setLatestSession(
        ended({ createdAt: minutesAgo(4), endedAt: minutesAgo(3) })
      )
      expect(cooldownAfterStart()).toBe(1)
    })
  })

  describe('startCooldownInterval', () => {
    const endedByStudent = (startedMinutesAgo: number) => ({
      createdAt: minutesAgo(startedMinutesAgo),
      endedAt: now,
      endedByUserId: 'student-id',
    })

    it('sets the cooldown immediately', () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()
      expect(store.cooldownMinutes).toBe(3)
      expect(store.hasCooldown).toBe(true)
    })

    it('resets a stale cooldown to 0', () => {
      store.cooldownMinutes = 4
      store.startCooldownInterval()
      expect(store.cooldownMinutes).toBe(0)
      expect(store.hasCooldown).toBe(false)
    })

    it('starts no timer when there is no cooldown', () => {
      store.startCooldownInterval()
      expect(store.cooldownMinutes).toBe(0)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('counts down once a minute and stops at zero', async () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()
      expect(vi.getTimerCount()).toBe(1)

      await vi.advanceTimersByTimeAsync(MINUTE_MS)
      expect(store.cooldownMinutes).toBe(2)
      await vi.advanceTimersByTimeAsync(MINUTE_MS)
      expect(store.cooldownMinutes).toBe(1)
      expect(vi.getTimerCount()).toBe(1)

      await vi.advanceTimersByTimeAsync(MINUTE_MS)
      expect(store.cooldownMinutes).toBe(0)
      expect(store.hasCooldown).toBe(false)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('keeps a single timer when restarted', () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()
      store.startCooldownInterval()
      expect(vi.getTimerCount()).toBe(1)
    })

    it('cancels the old timer when restarted with no cooldown', () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()
      setLatestSession({})
      store.startCooldownInterval()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('stopCooldownInterval cancels the timer', () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()
      store.stopCooldownInterval()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('does not update before a full minute has passed', async () => {
      setLatestSession(endedByStudent(2))
      store.startCooldownInterval()

      await vi.advanceTimersByTimeAsync(MINUTE_MS - 1)
      expect(store.cooldownMinutes).toBe(3)
    })
  })

  describe('fetchLatestSession', () => {
    const sessionData = {
      id: 'session-1',
      studentId: 'student-id',
      createdAt: minutesAgo(2).toISOString(),
      endedAt: now.toISOString(),
      endedByUserId: 'student-id',
    }

    it('stores the latest session', async () => {
      vi.spyOn(SessionService, 'getLatestSession').mockResolvedValue({
        sessionData,
      })

      await store.fetchLatestSession()

      expect(store.latestSession).toEqual(sessionData)
    })

    it('starts the cooldown for the fetched session', async () => {
      vi.spyOn(SessionService, 'getLatestSession').mockResolvedValue({
        sessionData,
      })

      await store.fetchLatestSession()

      expect(store.cooldownMinutes).toBe(3)
      expect(vi.getTimerCount()).toBe(1)
    })

    it('resets latestSession and logs when the request fails', async () => {
      const noticeError = vi
        .spyOn(LoggerService, 'noticeError')
        .mockImplementation(() => {})
      setLatestSession({ id: 'old-session' })
      vi.spyOn(SessionService, 'getLatestSession').mockRejectedValue(
        new Error('network down')
      )

      await expect(store.fetchLatestSession()).resolves.toBeUndefined()

      expect(store.latestSession).toEqual({})
      expect(noticeError).toHaveBeenCalledTimes(1)
      expect(noticeError).toHaveBeenCalledWith(
        expect.stringContaining(
          'Could not set latest session in session store: '
        )
      )
      expect(noticeError.mock.calls[0][0]).toContain('network down')
    })

    it('unwraps HTTP error responses in the log message', async () => {
      const noticeError = vi
        .spyOn(LoggerService, 'noticeError')
        .mockImplementation(() => {})
      vi.spyOn(SessionService, 'getLatestSession').mockRejectedValue({
        status: 500,
        data: { err: 'Server exploded' },
      })

      await store.fetchLatestSession()

      expect(noticeError.mock.calls[0][0]).toContain('Server exploded')
    })

    it('starts no cooldown when the request fails', async () => {
      vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
      vi.spyOn(SessionService, 'getLatestSession').mockRejectedValue(
        new Error('nope')
      )

      await store.fetchLatestSession()

      expect(store.cooldownMinutes).toBe(0)
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('setZwibbler', () => {
    it('stores the whiteboard instance so other stores can call it', () => {
      const save = vi.fn().mockReturnValue('data:image/jpeg;base64,abc')
      store.setZwibbler({ save })

      const result = store.zwibbler?.save({ format: 'image/jpeg' })

      expect(save).toHaveBeenCalledWith({ format: 'image/jpeg' })
      expect(result).toBe('data:image/jpeg;base64,abc')
    })

    it('does not make the instance reactive', () => {
      const instance = { save: vi.fn() }
      store.setZwibbler(instance)
      expect(store.zwibbler).toBe(instance)
    })

    it('clears the instance with null', () => {
      store.setZwibbler({ save: vi.fn() })
      store.setZwibbler(null)
      expect(store.zwibbler).toBeNull()
    })
  })

  describe('setLatestSession', () => {
    it('stores the session', () => {
      store.setLatestSession({ id: 'session-1', createdAt: now })
      expect(store.latestSession).toEqual({ id: 'session-1', createdAt: now })
    })

    it('replaces a previous session', () => {
      store.setLatestSession({ id: 'session-1', createdAt: now })
      store.setLatestSession({ id: 'session-2', createdAt: now })
      expect(store.latestSession?.id).toBe('session-2')
    })

    it('does not start a cooldown on its own', () => {
      store.setLatestSession({
        createdAt: minutesAgo(1),
        endedAt: now,
        endedByUserId: 'student-id',
      })
      expect(store.cooldownMinutes).toBe(0)
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('journeySessionData', () => {
    const data = {
      dropdownLabel: 'Essay help',
      key: 'essay',
      stepNumber: 1,
      title: 'Essay',
      subject: 'essay',
    }

    it('setJourneySessionData stores the data', () => {
      store.setJourneySessionData(data)
      expect(store.journeySessionData).toEqual(data)
    })

    it('clearJourneySessionData resets it to undefined', () => {
      store.setJourneySessionData(data)
      store.clearJourneySessionData()
      expect(store.journeySessionData).toBeUndefined()
    })

    it('clearJourneySessionData is a no-op when nothing is set', () => {
      store.clearJourneySessionData()
      expect(store.journeySessionData).toBeUndefined()
    })
  })

  describe('setChatSessionId', () => {
    const seedChat = (sessionId: string) => {
      store.setChatSessionId(sessionId)
      store.markChatMessageAsUnread(3)
    }

    it('Clears unread indices when the session id changes', () => {
      seedChat('session-1')
      store.setChatSessionId('session-2')
      expect(store.unreadChatMessageIndices).toEqual([])
    })

    it('Keeps unread indices when the session id is unchanged', () => {
      seedChat('session-1')
      store.setChatSessionId('session-1')
      expect(store.unreadChatMessageIndices).toEqual([3])
    })
  })

  describe('updateSession', () => {
    it.each([
      ['a live session clears notifications', {}, 0],
      [
        'an ended session leaves notifications alone',
        { endedAt: new Date() },
        1,
      ],
    ])('%s', (_label, extra, expectedCount) => {
      const notificationsStore = useNotificationsStore()
      notificationsStore.add({ id: 'session-request-1', title: 'Request' })

      store.updateSession({
        id: 'session-1',
        createdAt: new Date(),
        ...extra,
      } as SessionState)

      expect(notificationsStore.notifications).toHaveLength(expectedCount)
    })
  })

  describe('fetchSession', () => {
    it.each([
      [
        'a live fetched session clears notifications',
        { id: 'session-1', createdAt: new Date() },
        0,
      ],
      ['no live session leaves notifications alone', {}, 1],
    ])('%s', async (_label, sessionData, expectedCount) => {
      vi.spyOn(SessionService, 'getCurrentSession').mockResolvedValue({
        sessionData,
      })
      const notificationsStore = useNotificationsStore()
      notificationsStore.add({ id: 'session-request-1', title: 'Request' })

      await store.fetchSession()

      expect(notificationsStore.notifications).toHaveLength(expectedCount)
    })

    it('reuses the request already in flight', async () => {
      const getCurrentSession = vi
        .spyOn(SessionService, 'getCurrentSession')
        .mockResolvedValue({ sessionData: {} })

      await Promise.all([store.fetchSession(), store.fetchSession()])

      expect(getCurrentSession).toHaveBeenCalledTimes(1)
    })
  })

  describe('sessionStatus', () => {
    const student = { userType: 'student' }
    const volunteer = (extra = {}) => ({
      userType: 'volunteer',
      isOnboarded: true,
      isApproved: true,
      ...extra,
    })
    const liveSession = {
      id: 'session-1',
      createdAt: new Date(),
    } as SessionState

    const setStatusState = (
      user: Record<string, unknown> = {},
      session?: SessionState
    ) => {
      useUserStore().setUser(user)
      if (session) store.setSession(session)
    }

    it.each([
      [
        'a student who is not in a session',
        student,
        { text: 'Ready to chat', class: '' },
      ],
      [
        'an onboarded, approved volunteer',
        volunteer(),
        { text: 'Ready to help', class: '' },
      ],
      [
        'a completely banned user',
        { ...student, banType: 'complete' },
        { text: 'Paused', class: 'indicator--banned' },
      ],
      [
        'a shadow-banned user (not treated as banned)',
        { ...student, banType: 'shadow' },
        { text: 'Ready to chat', class: '' },
      ],
      [
        'a volunteer who has not finished onboarding',
        volunteer({ isOnboarded: false }),
        { text: 'Onboarding', class: 'indicator--onboarding' },
      ],
      [
        'an onboarded volunteer who is not yet approved',
        volunteer({ isApproved: false }),
        { text: 'Pending approval', class: 'indicator--onboarding' },
      ],
    ])('Reports %s', (_label, user, expected) => {
      setStatusState(user)
      expect(store.sessionStatus).toEqual(expected)
    })

    it('Reports "Chat in session" while a session is alive', () => {
      setStatusState(student, liveSession)
      expect(store.sessionStatus).toEqual({
        text: 'Chat in session',
        class: 'indicator--session',
      })
    })

    it('Does not report a session once it has ended', () => {
      setStatusState(student, { ...liveSession, endedAt: new Date() })
      expect(store.sessionStatus).toEqual({
        text: 'Ready to chat',
        class: '',
      })
    })

    it('Lets "Chat in session" win the text over "Paused"', () => {
      setStatusState({ ...student, banType: 'complete' }, liveSession)
      expect(store.sessionStatus.text).toBe('Chat in session')
    })

    it('Lets "Onboarding" win the text over "Chat in session"', () => {
      setStatusState(volunteer({ isOnboarded: false }), liveSession)
      expect(store.sessionStatus.text).toBe('Onboarding')
    })

    it('Appends overlapping classes without a separator (current behaviour)', () => {
      setStatusState({ ...student, banType: 'complete' }, liveSession)
      expect(store.sessionStatus.class).toBe(
        'indicator--bannedindicator--session'
      )
    })

    it('Tolerates a user with no fields', () => {
      setStatusState({})
      expect(store.sessionStatus).toEqual({
        text: 'Ready to chat',
        class: '',
      })
    })

    it('Recomputes when the user or session changes', () => {
      setStatusState(student)
      expect(store.sessionStatus.text).toBe('Ready to chat')

      store.setSession(liveSession)
      expect(store.sessionStatus.text).toBe('Chat in session')

      useUserStore().setUser({ ...student, banType: 'complete' })
      expect(store.sessionStatus.class).toBe(
        'indicator--bannedindicator--session'
      )
    })
  })

  describe('addMessage', () => {
    it('adds a message for the recap session to the recap session messages', () => {
      const directMessages = useDirectMessagesStore()
      directMessages.setRecapSession({ id: 'recap-1', messages: [] })
      const message = { sessionId: 'recap-1', contents: 'hello', msgId: 'm1' }

      store.addMessage(message as any)

      expect(directMessages.recapSession.messages).toEqual([message])
    })
  })
})
