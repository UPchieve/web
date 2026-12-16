// TODO: Review this test module.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import type {
  SessionTranslation,
  SessionTranslationsResponse,
} from '@/types/sessions'

vi.mock('@/services/NetworkService')
vi.mock('@/services/LoggerService', () => ({
  default: { noticeError: vi.fn() },
}))

const hola: SessionTranslation = {
  user: 'student',
  contents: 'hola',
  translation: 'hello',
  outcome: 'translated',
}
const hi: SessionTranslation = {
  user: 'coach',
  contents: 'hi',
  outcome: 'failed',
}
const getSessionTranslations = vi.mocked(NetworkService.getSessionTranslations)

describe('`session-translations` store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    getSessionTranslations.mockResolvedValue({ translations: [hola] })
  })

  // TODO: Review test.
  it('finds saved and live translations by sender and text', async () => {
    const store = useSessionTranslationsStore()
    await store.loadTranslations('session-1')
    store.addTranslation(hi)

    expect(
      store.findTranslation({ user: 'student', contents: 'hola' })
    ).toEqual(hola)
    expect(store.findTranslation({ user: 'coach', contents: 'hi' })).toEqual(hi)
    expect(
      store.findTranslation({ user: 'coach', contents: 'hola' })
    ).toBeUndefined()
  })

  // TODO: Review test.
  it('picks up translations missed while disconnected on a reload', async () => {
    const store = useSessionTranslationsStore()
    await store.loadTranslations('session-1')
    getSessionTranslations.mockResolvedValue({ translations: [hola, hi] })
    await store.loadTranslations('session-1')

    expect(store.findTranslation({ user: 'coach', contents: 'hi' })).toEqual(hi)
  })

  // TODO: Review test.
  it("drops one session's translations on loading another", async () => {
    const store = useSessionTranslationsStore()
    await store.loadTranslations('session-1')
    getSessionTranslations.mockResolvedValue({ translations: [] })
    await store.loadTranslations('session-2')

    expect(store.findTranslation(hola)).toBeUndefined()
  })

  // TODO: Review test.
  it("ignores a load that finishes after another session's", async () => {
    const store = useSessionTranslationsStore()
    let finishFirstLoad!: (saved: SessionTranslationsResponse) => void
    getSessionTranslations.mockReturnValueOnce(
      new Promise((resolve) => (finishFirstLoad = resolve))
    )
    const firstLoad = store.loadTranslations('session-1')
    getSessionTranslations.mockResolvedValue({ translations: [] })
    await store.loadTranslations('session-2')
    finishFirstLoad({ translations: [hola] })
    await firstLoad

    expect(store.findTranslation(hola)).toBeUndefined()
  })

  // TODO: Review test.
  it('logs a load that fails', async () => {
    getSessionTranslations.mockRejectedValue(new Error('down'))
    await useSessionTranslationsStore().loadTranslations('session-1')

    expect(LoggerService.noticeError).toHaveBeenCalled()
  })
})
