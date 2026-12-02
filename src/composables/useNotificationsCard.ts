import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import SimpleRingingBellIcon from '@/assets/icons/simple-ringing-notification-bell.svg?component'
import SquareTextIcon from '@/assets/square-text-icon.svg?component'
import type { ActionListItem } from '@/components/TaskCard.vue'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import {
  hasDismissedNotificationsCard,
  setDismissedNotificationsCard,
} from '@/services/BrowserStorageService'
import { useUserStore } from '@/stores/user'
import getNotificationPermission from '@/utils/get-notification-permission'
import setNotificationPermission from '@/utils/set-notification-permission'

export function useNotificationsCard() {
  const router = useRouter()
  const { user, hasSelectedAvailability } = storeToRefs(useUserStore())

  const notificationPermission = ref<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied'
  )
  const notificationsCardWasDismissed = ref(
    hasDismissedNotificationsCard(user.value.id)
  )

  const webNotificationsStatus = computed<ActionListItem['status']>(() =>
    notificationPermission.value === 'granted' ? 'complete' : 'not-started'
  )
  const hasSetAvailability = computed<ActionListItem['status']>(() =>
    hasSelectedAvailability.value ? 'complete' : 'not-started'
  )
  const hasCompletedAllNotificationActions = computed(
    () =>
      webNotificationsStatus.value === 'complete' &&
      hasSetAvailability.value === 'complete'
  )
  const shouldShowNotificationsCard = computed(
    () =>
      !notificationsCardWasDismissed.value &&
      !hasCompletedAllNotificationActions.value
  )

  function toggleDidDismissNotificationsCard() {
    AnalyticsService.captureEvent(EVENTS.SKIP_AVAILABILITY_REQT_CARD_DISMISSED)
    setDismissedNotificationsCard(user.value.id)
    notificationsCardWasDismissed.value = !notificationsCardWasDismissed.value
  }

  function onClickBrowserNotifications() {
    AnalyticsService.captureEvent(
      EVENTS.SKIP_AVAILABILITY_REQT_CLICKED_ENABLE_BROWSER_NOTIFICATIONS
    )
    const initialPermission = getNotificationPermission()
    if (initialPermission === 'default' || initialPermission === 'denied') {
      Notification.requestPermission((permission) => {
        setNotificationPermission(permission)
        notificationPermission.value = permission
      })
    }
  }

  function onClickSignupForTextNotifications() {
    AnalyticsService.captureEvent(
      EVENTS.SKIP_AVAILABILITY_REQT_CLICKED_SIGN_UP_FOR_TEXT_NOTIFICATIONS
    )
    router.push('/calendar')
  }

  const notificationActions = computed<ActionListItem[]>(() => [
    {
      title: 'Enable Browser Notifications',
      subtitle:
        notificationPermission.value === 'default'
          ? 'Optional'
          : notificationPermission.value === 'denied'
            ? 'Please edit your browser settings to enable notifications'
            : 'Completed',
      status: webNotificationsStatus.value,
      onClick: onClickBrowserNotifications,
      icon: SimpleRingingBellIcon,
      estimatedTimeToCompleteInMinutes: 1,
    },
    {
      title: 'Sign Up for Texts',
      subtitle: hasSelectedAvailability.value ? 'Completed' : 'Optional',
      status: hasSetAvailability.value,
      onClick: onClickSignupForTextNotifications,
      icon: SquareTextIcon,
      estimatedTimeToCompleteInMinutes: 1,
    },
  ])

  return {
    notificationsCardWasDismissed,
    shouldShowNotificationsCard,
    notificationActions,
    toggleDidDismissNotificationsCard,
  }
}
