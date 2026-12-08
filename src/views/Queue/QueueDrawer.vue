<script lang="ts" setup>
import { useSessionOfferStore } from '@/stores/session-offer'
import { storeToRefs } from 'pinia'
import CaretIcon from '@/assets/right-caret.svg'
import { computed, ref } from 'vue'
import ListSessions from '@/views/DashboardView/VolunteerDashboard/ListSessions/ListSessions.vue'
import QueueStatusRing from '@/views/Queue/QueueStatusRing.vue'
import LargeButton from '@/components/LargeButton.vue'
import { BUTTON_STATES } from './button-states'
import StopIcon from '@/assets/icons/square.svg'
import { useVolunteerStore } from '@/stores/volunteer'

const { isEligibleToJoinQueue, isInQueue, queueState } = storeToRefs(
  useSessionOfferStore()
)
const { showLockedSessions } = storeToRefs(useVolunteerStore())
const buttonState = computed(() => BUTTON_STATES[queueState.value])
const isExpanded = ref<boolean>(false)

function toggleOpen() {
  isExpanded.value = !isExpanded.value
}
</script>

<template>
  <div :class="['drawer', { 'drawer--open': isExpanded }]">
    <div class="bar">
      <div v-if="isInQueue" class="in-queue-indicator">
        <QueueStatusRing variant="mini" />
      </div>
      <span class="heading">Students</span>
      <div class="rightside">
        <LargeButton
          @click="buttonState.handler"
          :showArrow="false"
          :class="[
            { 'queue-button--joinable': buttonState.action === 'join queue' },
            { 'queue-button--leave': buttonState.action === 'leave queue' },
          ]"
          v-if="isEligibleToJoinQueue"
        >
          <span v-if="buttonState.action === 'leave queue'" class="stop">
            <StopIcon />
            Stop
          </span>
          <span v-else>
            {{ buttonState.text }}
          </span>
        </LargeButton>
        <button
          type="button"
          class="menu-button-container"
          :aria-expanded="isExpanded"
          aria-controls="queue-drawer-panel"
          :aria-label="
            isExpanded ? 'Hide student requests' : 'Show student requests'
          "
          @click="toggleOpen"
        >
          <CaretIcon
            :class="['caret-icon', { 'caret-icon--open': isExpanded }]"
          />
        </button>
      </div>
    </div>

    <!-- Collapses to 0 height when closed. -->
    <!-- The drawer is anchored to the bottom of the viewport so -->
    <!-- growing this panel pushes the bar upward. -->
    <div id="queue-drawer-panel" class="panel" :inert="!isExpanded">
      <div class="panel__clip">
        <div class="panel__content">
          <ListSessions :show-locked-sessions="showLockedSessions" />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
* {
  --offset: 24px;
  --bar-height: 56px;
  --duration: 0.3s;
}

.drawer {
  // positioned by the dock in App/index.vue, which receives clicks only
  // through its children
  pointer-events: auto;

  // sizing
  width: 450px;
  max-width: 100%;
  // let the dock shrink the drawer to fit between the header and the
  // attention boxes (flex items otherwise won't shrink below their content)
  min-height: 0;
  box-sizing: border-box;

  // colors
  border: 2px solid $c-soft-black;
  border-radius: 16px;
  background-color: white;
  box-shadow: -4px 4px 0 $c-soft-black;

  // layout
  display: flex;
  flex-direction: column;
}

.bar {
  height: var(--bar-height);
  // the bar (and its collapse button) never shrinks; only the list does
  flex-shrink: 0;
  box-sizing: border-box;
  padding: 8px 12px;
  margin: 8px 12px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--duration) ease;
  // takes the space left in the drawer below the bar
  flex: 1 1 auto;
  min-height: 0;

  .drawer--open & {
    grid-template-rows: 1fr;
  }

  &__clip {
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  &__content {
    // lets the list scroll when the dock cuts the drawer short
    min-height: 0;
    border-top: 1px solid $c-border-grey;
    max-height: 600px;
    overflow-y: auto;
  }
}

.heading {
  @include font-category('subheading');
}

.caret-icon {
  width: 18px;
  height: 18px;
  transform: rotate(-90deg);
  transition: transform var(--duration);

  :deep(path) {
    stroke-width: 2px;
  }

  &--open {
    transform: rotate(90deg);
  }
}

.menu-button-container {
  display: flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  border-radius: $radius-round;
  border: 2px solid $c-soft-black;
}

.rightside {
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (prefers-reduced-motion: reduce) {
  .panel,
  .caret-icon {
    transition: none;
  }
}

.queue-button--joinable {
  background-color: $c-information-blue;
  color: white;
  &:hover {
    background: darken($c-information-blue, 15%);
    transition:
      background 0.3s,
      transform 0.1s,
      box-shadow 0.1s;
    border-color: $c-information-blue;
  }
}

.queue-button--leave {
  color: $c-soft-black;
  border: 2px solid $c-soft-black;
}

button {
  &:hover {
    background: $c-background-blue;
    border-color: $c-information-blue;
    transition:
      background 0.3s,
      transform 0.1s,
      box-shadow 0.1s;
  }
}

.stop {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  svg {
    width: 16px;
    height: 16px;
  }

  &:hover {
    background: $c-background-blue;
    border-color: $c-information-blue;
    transition:
      background 0.3s,
      transform 0.1s,
      box-shadow 0.1s;
  }
}
</style>
