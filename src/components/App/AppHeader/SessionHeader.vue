<template>
  <div class="session-header">
    <div class="session-header__left">
      <router-link to="/dashboard" class="session-header__dashboard-link"
        >← Back to dashboard</router-link
      >
    </div>
    <div class="session-header__center">
      <router-link to="/">
        <img class="session-header__logo" :src="logoUrl" alt="UPchieve" />
      </router-link>
    </div>
    <div class="session-header__right">
      <report-session-button
        v-if="isSessionView && sessionId && canReport"
        :variant="'tertiary'"
      />
      <end-session-button
        v-if="isSessionView && sessionId"
        :variant="'secondary'"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import logoUrl from '@/assets/logos/header-logo-teal.svg?url'
import ReportSessionButton from '@/components/ReportSessionButton.vue'
import EndSessionButton from '@/components/EndSessionButton.vue'
import { useUserStore } from '@/stores/user'
import { useSessionStore } from '@/stores/session'

defineOptions({ name: 'session-header' })

const { isVolunteer, isStudent } = storeToRefs(useUserStore())
const { session, isSessionWaitingForVolunteer } = storeToRefs(useSessionStore())

const route = useRoute()
const isSessionView = computed(() => route.name === 'SessionView')

const sessionId = computed(() => session.value?.id)
const canReport = computed(
  () =>
    isVolunteer.value ||
    (isStudent.value && !isSessionWaitingForVolunteer.value)
)
</script>

<style lang="scss" scoped>
.session-header {
  @include flex-container(row, space-between, center);
  flex: 1;
  background-color: var(--bg-color);

  @include header-child;

  & > * {
    flex-basis: 1px;
    flex-grow: 1;
  }

  &__left {
    text-align: left;
  }

  &__center {
    text-align: center;
  }

  &__right {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  &__logo {
    width: 94px;
    height: 40px;
  }

  &__dashboard-link {
    text-decoration: none;
    color: var(--text-color);
  }
}
</style>
