import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSpeakingActivityReporter } from '@/state-machines/speaking-activity'

describe('speaking activity reporter', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sends start, periodic refreshes, and stop without sending message content', () => {
    const send = vi.fn()
    const reporter = createSpeakingActivityReporter('session-1', send)
    reporter.update(true)
    reporter.update(true)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenLastCalledWith({
      sessionId: 'session-1',
      isSpeaking: true,
    })
    vi.advanceTimersByTime(4000)
    expect(send).toHaveBeenCalledTimes(3)
    reporter.update(false)
    expect(send).toHaveBeenLastCalledWith({
      sessionId: 'session-1',
      isSpeaking: false,
    })
    vi.advanceTimersByTime(4000)
    expect(send).toHaveBeenCalledTimes(4)
  })

  it('stops the heartbeat when the meeting is cleaned up', () => {
    const send = vi.fn()
    const reporter = createSpeakingActivityReporter('session-1', send)
    reporter.update(true)
    reporter.stop()
    reporter.stop()
    vi.advanceTimersByTime(6000)
    expect(send).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenLastCalledWith({
      sessionId: 'session-1',
      isSpeaking: false,
    })
  })
})
