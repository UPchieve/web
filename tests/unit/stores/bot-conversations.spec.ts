import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useBotConversationsStore } from '@/stores/bot-conversations'
import ModerationService from '@/services/ModerationService'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { DISPLAY_CONTEXT } from '@/constants/bot-conversations'

vi.mock('@/services/ModerationService')
vi.mock('@/services/AnalyticsService')

const MODERATION_ERROR =
  'Messages cannot contain personal information, profanity, or links to third party video services'

describe('sendMessage moderation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useUserStore().setUser({ id: 'u1', isVolunteer: false })
  })

  it.each([
    {
      who: 'a student',
      isVolunteer: false,
      failures: { profanity: 'bad word', pii: 'email' },
      expected: `${MODERATION_ERROR}:  profanity, pii (email)`,
    },
    {
      who: 'a volunteer',
      isVolunteer: true,
      failures: { profanity: 'bad word' },
      expected: `${MODERATION_ERROR}:  profanity (bad word)`,
    },
  ])(
    'shows the failure wording for $who',
    async ({ isVolunteer, failures, expected }) => {
      useUserStore().setUser({ id: 'u1', isVolunteer })
      vi.mocked(ModerationService.checkIfMessageIsClean).mockResolvedValue({
        isClean: false,
        failures,
      } as never)
      const store = useBotConversationsStore()

      const sent = await store.sendMessage({
        message: 'hi',
        displayContext: DISPLAY_CONTEXT.STAND_ALONE,
        subjectId: 1,
        source: 'test',
      })

      expect(sent).toBe(false)
      expect(store.errors).toEqual([expected])
      expect(store.messageIsSending).toBe(false)
    }
  )

  it('rejects a message flagged unclean without failure details', async () => {
    vi.mocked(ModerationService.checkIfMessageIsClean).mockResolvedValue(
      false as never
    )
    const store = useBotConversationsStore()

    const sent = await store.sendMessage({
      message: 'hi',
      displayContext: DISPLAY_CONTEXT.STAND_ALONE,
      subjectId: 1,
      source: 'test',
    })

    expect(sent).toBe(false)
    expect(store.errors).toEqual([MODERATION_ERROR])
  })

  it('moderates a first standalone message with a null sessionId and reports creation success', async () => {
    vi.mocked(ModerationService.checkIfMessageIsClean).mockResolvedValue(
      true as never
    )
    const userMessage = {
      tutorBotConversationId: 'c1',
      userId: 'u1',
      senderUserType: 'student' as const,
      message: 'hi',
      createdAt: '2026-03-04T15:30:00.000Z',
    }
    vi.spyOn(NetworkService, 'createTutorBotSession').mockResolvedValue({
      conversationId: 'c1',
      userId: 'u1',
      subjectId: 1,
      messages: [
        userMessage,
        {
          ...userMessage,
          senderUserType: 'bot' as const,
          message: 'hello',
          traceId: 't1',
          observationId: null,
          status: 'ok',
        },
      ],
    })
    const store = useBotConversationsStore()

    const sent = await store.sendMessage({
      message: 'hi',
      displayContext: DISPLAY_CONTEXT.STAND_ALONE,
      subjectId: 1,
      source: 'test',
    })

    expect(ModerationService.checkIfMessageIsClean).toHaveBeenCalledWith({
      message: 'hi',
      sessionId: null,
      source: 'test',
    })
    expect(sent).toBe(true)
    expect(store.currentConversation).toMatchObject({ conversationId: 'c1' })
    expect(store.messageIsSending).toBe(false)
  })
})
