import { describe, it, expect, vi, beforeEach } from 'vitest'

const newrelic = vi.hoisted(() => {
  const nr = {
    setErrorHandler: vi.fn(),
    setUserId: vi.fn(),
    log: vi.fn(),
    noticeError: vi.fn(),
  }
  ;(window as unknown as { newrelic: typeof nr }).newrelic = nr
  return nr
})

import LoggerService from '@/services/LoggerService'

describe('LoggerService.noticeError', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    ['an Error cause', new Error('google said no'), 'google said no'],
    ['a string cause', 'timeout', 'timeout'],
  ])('sends %s to New Relic and keeps customData', (_n, cause, expected) => {
    const err = new Error('outer', { cause })
    LoggerService.noticeError(err, { action: 'registerStudent' })

    const attrs = { action: 'registerStudent', cause: expected }
    expect(newrelic.noticeError).toHaveBeenCalledWith(err, attrs)
    expect(newrelic.log).toHaveBeenCalledWith(err, {
      customAttributes: attrs,
      level: 'error',
    })
  })

  it.each([
    ['a string', 'Could not save', { context: 'Could not save', cause: 'x' }],
    ['undefined', undefined, { cause: 'x' }],
  ])('keeps %s customData alongside a cause', (_n, data, attrs) => {
    const err = new Error('outer', { cause: 'x' })
    LoggerService.noticeError(err, data)
    expect(newrelic.noticeError).toHaveBeenCalledWith(err, attrs)
  })

  it('passes customData through when there is no cause', () => {
    const err = new Error('plain')
    const data = { a: 1 }
    LoggerService.noticeError(err, data)
    expect(newrelic.noticeError).toHaveBeenCalledWith(err, data)
  })
})
