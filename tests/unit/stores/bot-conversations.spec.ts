import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useBotConversationsStore } from '@/stores/bot-conversations'
import ModerationService from '@/services/ModerationService'
import NetworkService from '@/services/NetworkService'
import vuexStore from '@/store'
import { DISPLAY_CONTEXT } from '@/constants/bot-conversations'

vi.mock('@/services/ModerationService')
vi.mock('@/services/NetworkService')
vi.mock('@/services/AnalyticsService')

const MODERATION_ERROR =
  'Messages cannot contain personal information, profanity, or links to third party video services'

describe('sendMessage moderation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vuexStore.commit('user/setUser', { id: 'u1', isVolunteer: false })
  })

  afterEach(() => {
    vuexStore.commit('user/setUser', {})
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
      vuexStore.commit('user/setUser', { id: 'u1', isVolunteer })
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
    vi.mocked(NetworkService.createTutorBotSession).mockResolvedValue({
      data: { conversationId: 'c1', subjectId: 1, messages: [] },
    } as never)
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
