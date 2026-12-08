<template>
  <div class="notifications-container">
    <div
      v-if="notifications[0]?.modal"
      class="backdrop"
      @click="onBackdropClick"
    />
    <transition-group class="transition-group" name="list" tag="div">
      <attention-box
        v-for="(notification, index) in notifications"
        v-bind:key="notification.id"
        :notification="notification"
        :data-testid="`notification-${notification.id}`"
        :ref="index ? undefined : 'front'"
        :others-waiting="index ? 0 : othersWaiting"
        :style="{ '--depth': index }"
        :class="{
          'is-behind': index > 0,
          'is-hidden': index >= MAX_VISIBLE,
        }"
      />
    </transition-group>
  </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useNotificationsStore } from '@/stores/notifications'
import { useVolunteerStore } from '@/stores/volunteer'
import AttentionBox from '@/components/AttentionBox.vue'

defineOptions({ name: 'AttentionBoxes' })

const MAX_VISIBLE = 3

const { notifications } = storeToRefs(useNotificationsStore())
const { availableSessions } = storeToRefs(useVolunteerStore())

const frontBoxes = useTemplateRef<InstanceType<typeof AttentionBox>[]>('front')

const othersWaiting = computed(() => {
  const frontId = notifications.value[0]?.id
  return availableSessions.value.filter(({ id }) => id !== frontId).length
})

function onBackdropClick() {
  if (!notifications.value[0]?.dismissOnBackdropClick) return
  frontBoxes.value?.[0]?.clickSecondaryCta()
}
</script>

<style lang="scss" scoped>
// positioned by the dock in App/index.vue
.notifications-container {
  width: 480px;
  max-width: 100%;
  // the attention boxes take precedence over the rest of the dock
  flex-shrink: 0;
  pointer-events: none;
  @include breakpoint-below('small') {
    width: auto;
  }
}
.backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 40%);
  pointer-events: auto;
  animation: fade-in 0.3s;
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
}

.transition-group {
  --behind-offset: 12px;
  display: grid;
  align-items: end;

  // the boxes behind the front one are shifted up with a transform, which
  // doesn't take up layout space. reserve that room so whatever sits above
  // the stack doesn't overlap them.
  &:has(> :nth-child(2)) {
    padding-top: var(--behind-offset);
  }
  &:has(> :nth-child(3)) {
    padding-top: calc(2 * var(--behind-offset));
  }

  > * {
    grid-area: 1/1;
    z-index: calc(-1 * var(--depth));
    transform-origin: top;
    transform: translateY(calc(var(--depth) * -1 * var(--behind-offset)))
      scale(calc(1 - var(--depth) * 0.05));
    transition: 0.3s;
  }

  > .is-behind {
    pointer-events: none;
    background: $c-background-grey;
  }

  > .is-hidden {
    opacity: 0;
  }
}

.list-enter-active {
  animation:
    slide-in 0.6s cubic-bezier(0.34, 1.56, 0.64, 1),
    pop 0.6s;
}

.list-leave-active {
  animation: slide-out 0.3s ease-in-out forwards;
}

@keyframes slide-in {
  from {
    opacity: 0;
    transform: translateY(260px);
  }
}

@keyframes pop {
  60% {
    scale: 1.05;
  }
}

@keyframes slide-out {
  from {
    opacity: 1;
    transform: translateX(0px);
  }
  to {
    opacity: 0;
    transform: translateX(400px);
  }
}
</style>
