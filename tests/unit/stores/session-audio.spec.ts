import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionAudioStore } from '@/stores/live-media/session-audio'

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
})
