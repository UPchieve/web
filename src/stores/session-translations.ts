import { ref } from 'vue'
import { defineStore } from 'pinia'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import type { SessionTranslation } from '@/types/sessions'

const keyOf = (message: { user?: string; contents: string }) =>
  `${message.user}\n${message.contents}`

export const useSessionTranslationsStore = defineStore(
  'session-translations',
  () => {
    const loadedSessionId = ref<string>()
    const translations = ref(new Map<string, SessionTranslation>())

    function addTranslation(translation: SessionTranslation) {
      translations.value.set(keyOf(translation), translation)
    }

    async function loadTranslations(sessionId: string) {
      if (loadedSessionId.value !== sessionId) {
        loadedSessionId.value = sessionId
        translations.value = new Map()
      }
      try {
        const { translations: saved } =
          await NetworkService.getSessionTranslations(sessionId)
        if (loadedSessionId.value === sessionId) saved.forEach(addTranslation)
      } catch (err) {
        LoggerService.noticeError(err)
      }
    }

    function findTranslation(message: { user?: string; contents: string }) {
      return translations.value.get(keyOf(message))
    }

    return { translations, addTranslation, loadTranslations, findTranslation }
  }
)
