import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import SessionView from '@/views/SessionView/index.vue'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { useBotConversationsStore } from '@/stores/bot-conversations'
import { networkErrorFromServer } from '../../helpers/network-error'

vi.mock('@/socket', () => ({ socket: { emit: vi.fn(), on: vi.fn() } }))
vi.mock('@/services/LoggerService', () => ({
  default: { noticeError: vi.fn() },
}))

const aiTutorSetupProps = (
  SessionView as unknown as {
    watch: {
      aiTutorSetupProps: (this: object, props: object) => Promise<void>
    }
  }
).watch.aiTutorSetupProps

describe('partner speech from chat transcriptions', () => {
  const options = SessionView as any
  const makeView = () => ({
    snapshot: { context: { isMeetingJoined: false, isPartnerMicMuted: true } },
    sessionId: 'session-1',
    sessionPartner: { id: 'partner-1' },
    isPartnerOnline: true,
    isSessionInProgress: true,
    recentPartnerSpeech: false,
    recentPartnerSpeechTimeout: null,
    hasPartnerSpeakingSignal: false,
  })

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('shows recent partner speech and extends the indicator for new transcriptions', () => {
    const view = makeView()
    const message = {
      type: 'audio-transcription',
      sessionId: 'session-1',
      user: 'partner-1',
    }
    options.watch.messageData.call(view, message)
    expect(options.computed.isPartnerSpeaking.call(view)).toBe(true)
    expect(
      options.computed.partnerPresence.call({
        ...view,
        isPartnerSpeaking: true,
      })
    ).toBe('is speaking')
    vi.advanceTimersByTime(5000)
    options.watch.messageData.call(view, message)
    vi.advanceTimersByTime(5000)
    expect(view.recentPartnerSpeech).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(view.recentPartnerSpeech).toBe(false)
    expect(
      options.computed.partnerPresence.call({
        ...view,
        isPartnerSpeaking: false,
      })
    ).toBe('is in session')
  })

  it('ignores unrelated messages and uses Chime state once joined', () => {
    const view = makeView()
    for (const message of [
      { type: 'text', sessionId: 'session-1', user: 'partner-1' },
      {
        type: 'audio-transcription',
        sessionId: 'another-session',
        user: 'partner-1',
      },
      { type: 'audio-transcription', sessionId: 'session-1', user: 'me' },
    ])
      options.watch.messageData.call(view, message)
    expect(view.recentPartnerSpeech).toBe(false)
    view.recentPartnerSpeech = true
    view.snapshot.context = {
      ...view.snapshot.context,
      isMeetingJoined: true,
      isPartnerSpeaking: false,
    } as any
    expect(options.computed.isPartnerSpeaking.call(view)).toBe(false)
  })

  it('uses partner start and stop signals and expires missing stops', () => {
    const view = makeView()
    const signal = {
      sessionId: 'session-1',
      userId: 'partner-1',
      isSpeaking: true,
    }
    options.watch.partnerSpeakingActivity.call(view, {
      ...signal,
      userId: 'other',
    })
    expect(view.recentPartnerSpeech).toBe(false)
    options.watch.partnerSpeakingActivity.call(view, signal)
    expect(view.recentPartnerSpeech).toBe(true)
    vi.advanceTimersByTime(5000)
    options.watch.partnerSpeakingActivity.call(view, signal)
    vi.advanceTimersByTime(5000)
    expect(view.recentPartnerSpeech).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(view.recentPartnerSpeech).toBe(false)
    options.watch.partnerSpeakingActivity.call(view, signal)
    options.watch.partnerSpeakingActivity.call(view, {
      ...signal,
      isSpeaking: false,
    })
    expect(view.recentPartnerSpeech).toBe(false)
    options.watch.messageData.call(view, {
      type: 'audio-transcription',
      sessionId: 'session-1',
      user: 'partner-1',
    })
    expect(view.recentPartnerSpeech).toBe(false)
    view.isSessionInProgress = false
    options.watch.partnerSpeakingActivity.call(view, signal)
    expect(view.recentPartnerSpeech).toBe(false)
  })

  it('offers the listening prompt when the partner starts speaking with the speaker off', () => {
    const setDisplayCallStatus = vi.fn()
    options.watch.isPartnerSpeaking.call(
      {
        everShownDisplayCallStatus: false,
        isSpeakerMuted: true,
        sessionPartner: { firstName: 'Student' },
        setDisplayCallStatus,
      },
      true
    )
    expect(setDisplayCallStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        main: 'Student is speaking',
        secondary: 'Click the speaker icon to listen',
      })
    )
  })
})

describe('SessionView.aiTutorSetupProps', () => {
  const props = {
    currentTutorBotConversationSessionId: null,
    aiWidgetEnabled: true,
    sessionId: 'session-1',
    isFetchingConversation: false,
  }
  const sessionView = {
    mobileMode: true,
    aiWidgetEnabled: true,
    didAutoOpen: false,
    aiWidgetHidden: true,
    currentTutorBotConversation: null,
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(LoggerService.noticeError).mockClear()
  })

  it('sets the conversation returned for the session', async () => {
    const transcript = {
      conversationId: 'conv-1',
      userId: 'u1',
      subjectId: 1,
      messages: [],
    }
    vi.spyOn(
      NetworkService,
      'getOrCreateTutorBotConversationWithMessagesBySessionId'
    ).mockResolvedValue(transcript)
    const getMessages = vi
      .spyOn(NetworkService, 'getAllMessagesForBotConversation')
      .mockResolvedValue(transcript)

    await aiTutorSetupProps.call(sessionView, props)

    expect(getMessages).toHaveBeenCalledWith('conv-1')
    expect(useBotConversationsStore().currentConversation).toMatchObject({
      conversationId: 'conv-1',
    })
  })

  it('logs and leaves the conversation unset when the fetch fails', async () => {
    const error = networkErrorFromServer(500, { err: 'boom' })
    vi.spyOn(
      NetworkService,
      'getOrCreateTutorBotConversationWithMessagesBySessionId'
    ).mockRejectedValue(error)
    const getMessages = vi.spyOn(
      NetworkService,
      'getAllMessagesForBotConversation'
    )

    await aiTutorSetupProps.call(sessionView, props)

    expect(getMessages).not.toHaveBeenCalled()
    expect(LoggerService.noticeError).toHaveBeenCalledOnce()
    expect(useBotConversationsStore().isFetchingConversation).toBe(false)
    expect(useBotConversationsStore().currentConversation).toEqual({})
  })
})
