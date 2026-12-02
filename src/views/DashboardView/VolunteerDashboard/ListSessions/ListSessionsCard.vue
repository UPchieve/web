<script lang="ts">
export function getShowLockedSessionKey(userId?: string) {
  return `SHOW_LOCKED_SESSIONS-${userId}`
}
</script>

<script lang="ts" setup>
import TaskCard from '@/components/TaskCard.vue'
import WebNotificationsButton from '@/components/WebNotificationsButton.vue'
import ListSessions from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessions.vue'
import { useUserStore } from '@/stores/user'
import { computed, onBeforeMount, ref } from 'vue'
import { useRouter } from 'vue-router'
import MenuContent from '@/views/DashboardView/VolunteerDashboard/ListSessions/MenuContent.vue'
import Menu from '@/components/Menu.vue'
import LargeButton from '@/components/LargeButton.vue'
import { rejoinSession } from '@/utils/session'
import GearIcon from '@/assets/icons/gear.svg'
import QueueButton from '@/views/DashboardView/VolunteerDashboard/QueueButton.vue'
import { useSessionOfferStore } from '@/stores/session-offer'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionStore } from '@/stores/session'
import { storeToRefs } from 'pinia'
import type { LockedSession } from '@/composables/useLockedSessionClick'

const userStore = useUserStore()
const volunteerStore = useVolunteerStore()
const sessionStore = useSessionStore()
const router = useRouter()
const isSessionAlive = computed(() => sessionStore.isSessionAlive)
const sessionPath = computed(() => sessionStore.sessionPath)
const { isQueueEligible } = storeToRefs(useSessionOfferStore())

const props = defineProps<{
  notificationsCardWasDismissed: boolean
  sessionClickOverride?: (session: LockedSession) => void
}>()

const showLockedSessions = ref<boolean>(true)
const showLockedSessionsKey = computed(() => {
  return getShowLockedSessionKey(userStore.user?.id)
})
const shouldShowLockedSessions = computed(() => {
  const localStorageValue: string | null = localStorage.getItem(
    showLockedSessionsKey.value
  )
  if (!localStorageValue) return showLockedSessions.value
  return JSON.parse(localStorageValue)
})

function toggleShowLockedSessions() {
  showLockedSessions.value = !showLockedSessions.value
  localStorage.setItem(
    showLockedSessionsKey.value,
    JSON.stringify(showLockedSessions.value)
  )
}

onBeforeMount(() => {
  showLockedSessions.value = shouldShowLockedSessions.value
})

function rejoinHelpSession() {
  const role = sessionStore.roleInCurrentSession
  if (!role) return
  rejoinSession(
    {
      $router: router,
    },
    sessionPath.value,
    userStore.userType,
    role
  )
}

// Menu
const isMenuOpen = ref<boolean>(false)
function toggleMenuOpen(value: boolean) {
  isMenuOpen.value = value
}

const studentsCardSubtitle = computed(() => {
  return volunteerStore.isReadyToTutor
    ? undefined
    : 'Students waiting for help will show up below'
})

const heading = ref()
function scrollToTop() {
  heading.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div>
    <TaskCard
      title="Students"
      :subtitle="studentsCardSubtitle"
      headingAlign="left"
    >
      <template v-slot:header>
        <div ref="heading" class="header">
          <span class="title">Students</span>
          <Menu
            location="bottom center"
            :buttonHeightPx="20"
            caretThickness="bold"
            :isOpen="isMenuOpen"
            @update:isOpen="toggleMenuOpen"
          >
            <template v-slot:icon>
              <GearIcon class="icon" />
            </template>
            <template v-slot:content>
              <MenuContent
                :showLockedSessions="showLockedSessions"
                @toggleShowLockedSessions="toggleShowLockedSessions"
              />
            </template>
          </Menu>
        </div>
        <div class="notifications-button-container">
          <WebNotificationsButton
            v-if="props.notificationsCardWasDismissed"
            class="notifications-button"
          />
        </div>
      </template>
      <template v-slot:content>
        <QueueButton
          v-if="isQueueEligible"
          class="queue-button"
          data-testid="queue-button"
        />
        <div class="waiting-students-content">
          <div class="available-sessions-container sessions-list-container">
            <ListSessions
              v-if="!isSessionAlive"
              :showLockedSessions="showLockedSessions"
              :sessionClickOverride="props.sessionClickOverride"
              @changedPage="scrollToTop"
            />
            <div v-else class="rejoin-session-container">
              <LargeButton
                variant="primary-blue"
                type="button"
                @click.prevent="rejoinHelpSession()"
              >
                Rejoin your coaching session
              </LargeButton>
            </div>
          </div>
        </div>
      </template>
    </TaskCard>
  </div>
</template>

<style lang="scss" scoped>
.waiting-students-content {
  width: 100%;
}

.rejoin-session-container {
  width: 100%;
  display: flex;
  justify-content: center;
}

.header {
  display: flex;
  flex-direction: row;
  width: 100%;
  justify-content: space-between;
}

.icon {
  width: 20px;
  height: 20px;
}

.queue-button {
  --queue-width: 118px;

  height: var(--queue-width);
  width: var(--queue-width);
  position: absolute;
  top: calc(-1 * (var(--queue-width) / 2)); // shift it up by 1/2 the size of it
}
</style>
