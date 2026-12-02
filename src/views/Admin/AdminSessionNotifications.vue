<template>
  <div class="session-notifications">
    <div class="session-notifications__back" @click="goBack">
      <span>← Back</span>
    </div>
    <div
      v-for="notif in notifications"
      :key="notif.id"
      class="session-notifications__notif"
    >
      <notification-preview :notification="notif" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import type { SessionNotificationsResponse } from '@upchieve/api-contracts/sessions'
import NotificationPreview from '@/components/Admin/NotificationPreview.vue'

const route = useRoute()
const router = useRouter()

const notifications = ref<SessionNotificationsResponse['notifications']>([])

function goBack() {
  router.go(-1)
}

async function loadNotifications() {
  const {
    data: { notifications: loaded },
  } = await NetworkService.adminGetSessionNotifications(
    String(route.params.sessionId)
  )
  notifications.value = loaded
}

loadNotifications()
</script>

<style lang="scss" scoped>
.session-notifications {
  background: #fff;
  margin: 10px;
  padding: 20px 15px;
  border-radius: 8px;
  overflow-x: scroll;
  text-align: left;

  @include breakpoint-above('medium') {
    margin: 40px;
    padding: 40px;
  }

  &__back {
    margin: 0 0 20px 0;
    display: inline-flex;
    align-items: center;
    color: #417db1;
    border-radius: 20px;
    padding: 5px 15px;
    cursor: pointer;

    &:hover {
      background: #f7fcfe;
    }
  }
}
</style>
