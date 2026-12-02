<template>
  <div class="notification-preview">
    <div class="notification-preview__section">{{ status }}</div>
    <div class="notification-preview__section">{{ sentAt }}</div>
    <div class="notification-preview__section">
      <router-link :to="`/admin/users/${volunteer._id}`">
        to {{ volunteer.firstname }}
      </router-link>
    </div>
    <div class="notification-preview__section">
      {{ organization }} volunteer
    </div>
    <div class="notification-preview__section">
      {{ priorityGroup }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SessionNotificationPublic } from '@upchieve/api-contracts/notifications'
import type { Uuid } from '@/types/shared'
import { dayjs } from '@/utils/time-utils'

type NotificationWithVolunteerId = Omit<
  SessionNotificationPublic,
  'volunteer'
> & {
  volunteer: SessionNotificationPublic['volunteer'] & { _id?: Uuid }
}

defineOptions({ name: 'NotificationPreview' })

const props = defineProps<{
  notification: NotificationWithVolunteerId
}>()

const volunteer = computed(() => props.notification.volunteer)

const status = computed(() => {
  if (props.notification.wasSuccessful) return `✅ ${props.notification.type}`
  return `❌ ${props.notification.type}`
})

const sentAt = computed(() =>
  dayjs(props.notification.sentAt).format('l, h:mm:ss a')
)

const organization = computed(
  () => volunteer.value.volunteerPartnerOrg || 'regular'
)

const priorityGroup = computed(() =>
  props.notification.priorityGroup
    ? props.notification.priorityGroup
    : 'No priority group stored'
)
</script>

<style lang="scss" scoped>
.notification-preview {
  display: flex;
  padding: 10px 0;
  height: 70px;
  align-items: center;

  &__section {
    flex-grow: 0;
    flex-shrink: 0;
    width: 180px;
    text-align: left;
  }
}
</style>
