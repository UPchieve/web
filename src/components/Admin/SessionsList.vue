<template>
  <div class="sessions-list-wrapper">
    <div class="sessions-list">
      <session-list-item
        v-for="session in sessions"
        :key="session._id"
        :session="session"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type {
  AdminFilteredSessionsPublic,
  SessionsToReviewPublic,
} from '@upchieve/api-contracts/sessions'
import type { PastSessionForAdminPublic } from '@/types/users'
import SessionListItem from './SessionListItem.vue'

defineOptions({ name: 'SessionsList' })

defineProps<{
  sessions: (
    | AdminFilteredSessionsPublic
    | SessionsToReviewPublic
    | PastSessionForAdminPublic
  )[]
}>()
</script>

<style lang="scss" scoped>
.sessions-list-wrapper {
  overflow-x: scroll;
}

.sessions-list {
  min-width: 750px;
  max-width: 1200px;
}
</style>
