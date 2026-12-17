import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { socket } from '@/socket'
import {
  removeRepeatedWords,
  useSessionAudioStore,
} from '@/stores/live-media/session-audio'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'

vi.mock('@/socket', () => ({ socket: { emit: vi.fn() } }))

const word = (
  content: string,
  startTimeMs: number,
  endTimeMs: number,
  externalUserId = 'student-1'
) => ({
  attendee: { externalUserId },
  type: 'pronunciation' as const,
  content,
  startTimeMs,
  endTimeMs,
})

const punctuation = (content: string) => ({
  ...word(content, 0, 0),
  type: 'punctuation' as const,
})

// TODO: Review approach.
const transcript = (externalUserId: string) => ({
  resultId: 'result-1',
  endTimeMs: Date.parse('2026-01-15T12:00:00.000Z'),
  alternatives: [
    {
      transcript: 'hello there',
      items: [
        word('hello', 0, 400, externalUserId),
        word('there', 400, 800, externalUserId),
      ],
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

    // TODO: Review test.
    it.each([
      ['es-US', 'hello'],
      [undefined, 'hello hello'],
    ])(
      'when Chime identifies the language as %s, sends "%s"',
      async (languageCode, message) => {
        await useSessionAudioStore().setCaptionMessage({
          ...transcript('student-1'),
          languageCode,
          alternatives: [
            {
              transcript: 'hello hello',
              items: [word('hello', 0, 400), word('hello', 20, 410)],
            },
          ],
        })

        expect(socket.emit).toHaveBeenCalledWith(
          'message',
          expect.objectContaining({ message })
        )
      }
    )
  })
})

describe('removeRepeatedWords', () => {
  // TODO: Review test.
  it.each([
    [
      'keeps words said twice',
      'No, no',
      [word('No', 100, 300), punctuation(','), word('no', 350, 550)],
      'No, no',
    ],
    [
      'drops words that overlap',
      'What? What',
      [word('What', 100, 400), punctuation('?'), word('What', 120, 410)],
      'What?',
    ],
    [
      'drops them in a language with no spaces',
      '你好你好',
      [
        word('你', 100, 200),
        word('好', 200, 300),
        word('你', 120, 210),
        word('好', 210, 310),
      ],
      '你好',
    ],
  ])('%s', (_, heard, items, kept) => {
    expect(removeRepeatedWords(heard, items)).toBe(kept)
  })
})
