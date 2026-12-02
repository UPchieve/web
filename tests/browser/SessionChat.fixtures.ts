import { useUserStore } from '@/stores/user'
import { useSessionAudioStore } from '@/stores/live-media/session-audio'

/**
 * Helper to generate ISO timestamp strings for test messages.
 */
const now = () => new Date().toISOString()

/**
 * Sets up the user and session audio stores for SessionChat voice chat tests.
 * Includes in-progress caption messages for testing voice chat UI.
 */
export function setUpVoiceChatStore() {
  useUserStore().setUser({
    id: 'user-1',
    firstName: 'Test',
    userType: 'student',
  })

  const sessionAudio = useSessionAudioStore()
  sessionAudio.myInProgressCaptionMessage = {
    text: 'I am speaking right now...',
    msgId: 'my-caption-1',
    userType: 'student',
    user: 'user-1',
  }
  sessionAudio.partnerInProgressCaptionMessage = {
    text: 'They are speaking too...',
    msgId: 'partner-caption-1',
    userType: 'volunteer',
    user: 'partner-1',
  }
}

/**
 * Creates a mock session object for SessionChat voice chat tests.
 * Includes completed messages and audio transcriptions.
 *
 * @param overrides - Partial session properties to override defaults
 * @returns Mock session object
 */
export function createVoiceChatMockSession(
  overrides: Record<string, any> = {}
) {
  const defaultSession = {
    id: 'session-1',
    messages: [
      {
        contents:
          'This is a really long message from me to test how the chat interface handles multi-line messages with proper text wrapping and avatar alignment. It should wrap nicely and the avatar from the partner should align correctly with their subsequent message bubble.',
        user: 'user-1',
        createdAt: now(),
        type: 'text',
      },
      {
        contents: 'Hello, this is a completed message',
        user: 'partner-1',
        createdAt: now(),
        type: 'text',
      },
      {
        contents: 'This is a completed transcription',
        user: 'partner-1',
        createdAt: now(),
        type: 'audio-transcription',
      },
    ],
    student: { id: 'user-1', firstName: 'Test' },
    volunteer: { id: 'partner-1', firstName: 'Partner' },
    pendingMessages: [],
  }

  return { ...defaultSession, ...overrides }
}
