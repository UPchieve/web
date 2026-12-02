import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { socket } from '@/socket'
import { useSessionAudioStore } from '@/stores/live-media/session-audio'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'

vi.mock('@/socket', () => ({ socket: { emit: vi.fn() } }))

const transcript = (externalUserId: string) => ({
  resultId: 'result-1',
  endTimeMs: Date.parse('2026-01-15T12:00:00.000Z'),
  alternatives: [
    {
      transcript: 'hello there',
      items: [{ attendee: { externalUserId }, type: 'pronunciation' as const }],
    },
  ],
})

describe('`session-audio` store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('clears a call status after its fade-out delay without marking it shown', () => {
    const store = useSessionAudioStore()
    store.setDisplayCallStatus({
      main: 'Partner is speaking',
      secondary: '',
      fadeOutAfterMs: 500,
    })
    expect(store.displayCallStatus).not.toBeNull()

    vi.advanceTimersByTime(500)
    expect(store.displayCallStatus).toBeNull()
    expect(store.everShownDisplayCallStatus).toBe(false)
  })

  it('marks the call status shown when dismissed immediately', () => {
    const store = useSessionAudioStore()
    store.setDisplayCallStatus({ main: 'Partner is speaking', secondary: '' })
    store.dismissDisplayCallStatus()
    expect(store.displayCallStatus).toBeNull()
    expect(store.everShownDisplayCallStatus).toBe(true)
  })

  describe('setCaptionMessage', () => {
    beforeEach(() => {
      vi.mocked(socket.emit).mockClear()
      useUserStore().setUser({ id: 'student-1', userType: 'student' })
      useSessionStore().setSession({ id: 'session-1', messages: [] } as any)
    })

    it('adds my final transcript as a pending message and emits it to the session', async () => {
      await useSessionAudioStore().setCaptionMessage(transcript('student-1'))

      expect(useSessionStore().session.pendingMessages).toEqual([
        {
          contents: 'hello there',
          type: 'audio-transcription',
          user: 'student-1',
          userType: 'student',
          msgId: 'result-1',
        },
      ])
      expect(socket.emit).toHaveBeenCalledWith('message', {
        sessionId: 'session-1',
        user: { id: 'student-1', _id: 'student-1' },
        message: 'hello there',
        source: '',
        type: 'audio-transcription',
        saidAt: '2026-01-15T12:00:00.000Z',
        msgId: 'result-1',
      })
    })

    it('shows a partner final transcript as the other user type without emitting', async () => {
      useUserStore().setUser({ id: 'volunteer-1', userType: 'volunteer' })
      await useSessionAudioStore().setCaptionMessage(transcript('student-1'))

      expect(useSessionStore().session.pendingMessages).toEqual([
        {
          contents: 'hello there',
          type: 'audio-transcription',
          user: 'student-1',
          userType: 'student',
          msgId: 'result-1',
        },
      ])
      expect(socket.emit).not.toHaveBeenCalled()
    })
  })
})
