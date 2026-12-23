import { beforeEach, expect, it, vi, describe, afterEach } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import ChatBot from '@/views/SessionView/SessionChat/ChatBot.vue'
import { useSessionStore } from '@/stores/session'
import NetworkService from '@/services/NetworkService'
import { nextTick } from 'vue'
import {
  getSessionEndDMsMessage,
  getSessionEndedMessage,
} from '@/utils/chatbot-utils'
import { dayjs } from '@/utils/time-utils'
import type { CurrentSessionPublic } from '@upchieve/api-contracts/sessions'

describe('ChatBot', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.useFakeTimers()
    vi.spyOn(NetworkService, 'isSessionRecapEligible').mockResolvedValue({
      isEligible: true,
      isStudentDmsEnabled: false,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  type Overrides = {
    user?: Record<string, unknown>
    props?: Record<string, unknown>
  }

  const getWrapper = (overrides: Overrides = {}) => {
    const defaultProps = {
      isSessionRecapBot: false,
      isInRecap: false,
      currentSession: {} as CurrentSessionPublic,
      isDisplayingLanguagesSpoken: false,
    }
    useUserStore().setUser(overrides?.user ?? {})
    return shallowMount(ChatBot, {
      propsData: {
        ...defaultProps,
        ...(overrides?.props ?? {}),
      },
    })
  }
  describe('Direct Messages system message', () => {
    const currentSession = {
      id: 'session',
      student: { id: 'student' },
      volunteer: { id: 'volunteer' },
      isEnding: true,
      messages: [],
    }

    it('Shows the correct message to a volunteer in the recap view', async () => {
      const mockAddMessage = vi
        .spyOn(useSessionStore(), 'addMessage')
        .mockImplementation(() => {})
      const userId = currentSession.volunteer.id
      const session = { ...currentSession, endedAt: new Date().toISOString() }
      getWrapper({
        user: {
          id: userId,
          userType: 'volunteer',
        },
        props: {
          currentSession: session,
          isInRecap: true,
          isSessionRecapEligible: true,
          isSessionRecapBot: false,
        },
      })
      vi.runAllTimers()
      await nextTick()
      await flushPromises()

      const expectedMessage = getSessionEndDMsMessage(false, true)
      expect(mockAddMessage).toHaveBeenCalledTimes(1)
      expect(mockAddMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          contents: expectedMessage,
          createdAt: expect.anything(),
          user: null,
          hasHtml: true,
          sessionId: currentSession.id,
        })
      )
    })

    it('Shows the correct message to a student in the recap view', async () => {
      const mockAddMessage = vi
        .spyOn(useSessionStore(), 'addMessage')
        .mockImplementation(() => {})
      const userId = currentSession.student.id
      const session = {
        ...currentSession,
        endedAt: new Date().toISOString(),
      }
      getWrapper({
        user: {
          id: userId,
          userType: 'student',
        },
        props: {
          currentSession: session,
          isInRecap: true,
          isSessionRecapEligible: true,
          isSessionRecapBot: false,
        },
      })
      vi.runAllTimers()
      await nextTick()
      await flushPromises()

      const expectedMessage = getSessionEndDMsMessage(true, true)
      expect(mockAddMessage).toHaveBeenCalledTimes(1)
      expect(mockAddMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          contents: expectedMessage,
          createdAt: expect.anything(),
          user: null,
          hasHtml: true,
          sessionId: currentSession.id,
        })
      )
    })

    it('Does not launch the session ended chatbot messages if DMs have already been sent', async () => {
      const mockAddMessage = vi
        .spyOn(useSessionStore(), 'addMessage')
        .mockImplementation(() => {})
      const userId = currentSession.student.id
      const sessionEndedAt = dayjs().subtract(1, 'hour').toISOString()
      const dmMessageSentAt = dayjs().add(1, 'hour').toISOString()
      const session = {
        ...currentSession,
        endedAt: sessionEndedAt,
        messages: [
          {
            createdAt: dmMessageSentAt,
            user: userId,
          },
        ],
      }
      getWrapper({
        user: {
          id: userId,
          userType: 'student',
        },
        props: {
          currentSession: session,
          isInRecap: true,
          isSessionRecapEligible: true,
          isSessionRecapBot: false,
        },
      })
      vi.runAllTimers()
      await nextTick()
      await flushPromises()

      expect(mockAddMessage).not.toHaveBeenCalled()
    })
  })
  describe('Session ended system message when the session is not recap eligible', () => {
    const session = {
      id: 'session',
      student: { id: 'student' },
      volunteer: { id: 'volunteer' },
      messages: [],
      endedAt: new Date().toISOString(),
    }

    const sessionEndedMessageFor = async ({
      userId,
      isStudent,
    }: {
      userId: string
      isStudent: boolean
    }) => {
      const addMessage = vi
        .spyOn(useSessionStore(), 'addMessage')
        .mockImplementation(() => {})
      vi.spyOn(NetworkService, 'isSessionRecapEligible').mockResolvedValue({
        isEligible: false,
        isStudentDmsEnabled: false,
      })
      getWrapper({
        user: {
          id: userId,
          userType: isStudent ? 'student' : 'volunteer',
        },
        props: { currentSession: session, isInRecap: false },
      })
      vi.runAllTimers()
      await nextTick()
      await flushPromises()

      expect(addMessage).toHaveBeenCalledTimes(1)
      return addMessage.mock.calls[0][0].contents
    }

    it('thanks the student for working with their coach', async () => {
      const contents = await sessionEndedMessageFor({
        userId: session.student.id,
        isStudent: true,
      })

      expect(contents).toBe(getSessionEndedMessage(true))
    })

    it('thanks the volunteer for picking up the session', async () => {
      const contents = await sessionEndedMessageFor({
        userId: session.volunteer.id,
        isStudent: false,
      })

      expect(contents).toBe(getSessionEndedMessage(false))
    })

    it('follows session participation when the active role disagrees', async () => {
      const contents = await sessionEndedMessageFor({
        userId: session.volunteer.id,
        isStudent: true,
      })

      expect(contents).toBe(getSessionEndedMessage(false))
    })
  })
})
