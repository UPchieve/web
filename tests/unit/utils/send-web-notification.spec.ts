import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sendWebNotification from '@/utils/send-web-notification'
import LoggerService from '@/services/LoggerService'

vi.mock('@/services/AnalyticsService')
vi.mock('@/services/LoggerService')

function stubNotification(constructor: (title: string) => void) {
  const StubNotification = vi.fn(function (this: object, title: string) {
    constructor(title)
  })
  vi.stubGlobal(
    'Notification',
    Object.assign(StubNotification, { permission: 'granted' })
  )
  return StubNotification
}

describe('sendWebNotification', () => {
  beforeEach(() => {
    localStorage.setItem('notification-permission', 'granted')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('returns the web notification it sent', () => {
    const StubNotification = stubNotification(() => {})

    const notification = sendWebNotification('Ada needs help', { body: 'Hi' })

    expect(StubNotification).toHaveBeenCalledTimes(1)
    expect(notification).toBeInstanceOf(StubNotification)
  })

  it('logs and returns nothing when the browser refuses to create the notification', () => {
    const error = new TypeError('Illegal constructor')
    stubNotification(() => {
      throw error
    })

    const notification = sendWebNotification('Ada needs help', { body: 'Hi' })

    expect(notification).toBeUndefined()
    expect(LoggerService.noticeError).toHaveBeenCalledWith(error)
  })
})
