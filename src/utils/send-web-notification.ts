import LogoIcon from '@/assets/logos/logo-02.png'
import getNotificationPermission from '@/utils/get-notification-permission'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import { EVENTS } from '@/consts'

type NotificationData = {
  body: string
  tag?: string
  requireInteraction?: boolean
}

type AnalyticsMetadata = {
  [key: string]: unknown
}

function createNotification(title: string, options: NotificationOptions) {
  try {
    return new Notification(title, options)
  } catch (error) {
    LoggerService.noticeError(error)
  }
}

const sendWebNotification = (
  title: string,
  data: NotificationData,
  analyticsMetadata: AnalyticsMetadata = {}
): Notification | undefined => {
  // Check browser support
  if (!('Notification' in window)) return

  if (getNotificationPermission() === 'granted') {
    const notification = createNotification(title, { icon: LogoIcon, ...data })
    if (!notification) return
    const payload = {
      title,
      ...data,
      ...analyticsMetadata,
    }

    notification.onclick = () => {
      window.focus()
      AnalyticsService.captureEvent(
        EVENTS.USER_CLICKED_WEB_NOTIFICATION,
        payload
      )
    }
    AnalyticsService.captureEvent(EVENTS.USER_SENT_WEB_NOTIFICATION, payload)
    return notification
  }
}

export default sendWebNotification
