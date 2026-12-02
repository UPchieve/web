import { beforeEach, describe, expect, it, vi } from 'vitest'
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
