<script lang="ts" setup>
import TaskCard from '@/components/TaskCard.vue'
import WebNotificationsButton from '@/components/WebNotificationsButton.vue'
import ListSessions from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessions.vue'
import { useUserStore } from '@/stores/user'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import MenuContent from '@/views/DashboardView/VolunteerDashboard/ListSessions/MenuContent.vue'
import Menu from '@/components/Menu.vue'
import LargeButton from '@/components/LargeButton.vue'
import { rejoinSession } from '@/utils/session'
import GearIcon from '@/assets/icons/gear.svg'
import PopoutIcon from '@/assets/icons/popout.svg'
import QueueButton from '@/views/Queue/QueueButton.vue'
import { useSessionOfferStore } from '@/stores/session-offer'
import { useVolunteerStore } from '@/stores/volunteer'
import { useSessionStore } from '@/stores/session'
import { useAppStore } from '@/stores/app'
import { storeToRefs } from 'pinia'
import type { LockedSession } from '@/composables/useLockedSessionClick'

const userStore = useUserStore()
const volunteerStore = useVolunteerStore()
const sessionStore = useSessionStore()
const router = useRouter()
const isSessionAlive = computed(() => sessionStore.isSessionAlive)
const sessionPath = computed(() => sessionStore.sessionPath)
const appStore = useAppStore()
const { isEligibleToJoinQueue } = storeToRefs(useSessionOfferStore())

const props = defineProps<{
  notificationsCardWasDismissed: boolean
  sessionClickOverride?: (session: LockedSession) => void
}>()

const { showLockedSessions } = storeToRefs(volunteerStore)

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

function toggleQueueDrawer() {
  appStore.setHasQueueDrawer(!appStore.hasQueueDrawer)
}

const numSessions = ref<number>(0)
function onNewNumSessions(val: number) {
  numSessions.value = val
}
</script>

<template>
  <div>
    <TaskCard
      title="Students"
      :subtitle="studentsCardSubtitle"
      headingAlign="left"
      :class="['card', { 'card--no-sessions': numSessions === 0 }]"
    >
      <template v-slot:header>
        <div ref="heading" class="header">
          <div class="header-actions">
            <button
              v-if="userStore.isVolunteer && !isSessionAlive"
              type="button"
              data-testid="queue-drawer-popout"
              @click="toggleQueueDrawer"
            >
              <PopoutIcon class="icon" />
            </button>
            <Menu
              location="bottom center"
              :buttonHeightPx="20"
              caretThickness="bold"
              @update:isOpen="toggleMenuOpen"
              v-model:isOpen="isMenuOpen"
            >
              <template v-slot:icon>
                <GearIcon class="icon" />
              </template>
              <template v-slot:content>
                <MenuContent
                  :showLockedSessions="showLockedSessions"
                  @toggleShowLockedSessions="
                    volunteerStore.setShowLockedSessions(!showLockedSessions)
                  "
                />
              </template>
            </Menu>
          </div>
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
          v-if="isEligibleToJoinQueue"
          class="queue-button"
          data-testid="queue-button"
        />
        <div class="waiting-students-content">
          <div class="available-sessions-container sessions-list-container">
            <ListSessions
              class="list-sessions"
              v-if="!isSessionAlive"
              :showLockedSessions="showLockedSessions"
              :sessionClickOverride="props.sessionClickOverride"
              @changedPage="scrollToTop"
              @newLength="onNewNumSessions"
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
.card {
  gap: 0px;
  :deep(.heading-container) {
    padding-bottom: 0;
  }
  border: 1px solid $c-border-grey;

  // Add some padding on the sides when there is are no rows in the session list table.
  // But when we DO have rows, let them extend all the way to the edge of the card per the design.
  padding: 22px 0px 8px 0px;
  &--no-sessions {
    padding: 22px 16px;
  }
}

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
  flex-direction: column;
  width: 100%;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 16px;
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

  :deep(button) {
    --width: 77px;

    // shape and size
    width: var(--width);
    height: var(--width);
    padding: 0 4px;
    border-width: 2px;
    border-radius: 50%;
    box-shadow: 0 4px var(--box-shadow-color);

    // font
    font-size: 18px;
    font-weight: $font-weight-medium;

    // center the button over the ring
    position: absolute;
    left: 50%;
    top: 50%;
    // margins rather than translate, which the error shake animates
    margin: calc(var(--width) / -2) 0 0 calc(var(--width) / -2);
  }

  // Smaller text for the long "Unavailable during session" label. "Joining"
  // and "Leaving" (pending) are disabled too, but keep the normal size.
  &:not(.main-container--pending) :deep(button:disabled) {
    font-size: 12px;
  }
}

.header-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
</style>
