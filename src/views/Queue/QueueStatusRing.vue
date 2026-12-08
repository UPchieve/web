<script lang="ts" setup>
import QueueRing from '@/assets/dashboard_icons/volunteer/queue-button-ring.svg'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppStore } from '@/stores/app'
import TimeCounter from '@/components/TimeCounter.vue'
import { useSessionOfferStore } from '@/stores/session-offer'

// large: the hand-drawn ring around the queue button
// mini: a status dot with the ring's sparks, and the time queued below
// (no comments at the top of the template: they'd make it a multi-root
// fragment, and classes passed in from the parent would be dropped)
export type QueueStatusRingProps = {
  variant: 'mini' | 'large'
}

const props = defineProps<QueueStatusRingProps>()

const appStore = useAppStore()
const { queueState, isQueuePending, inQueueSince } = storeToRefs(
  useSessionOfferStore()
)
const prefersReducedMotion = computed(
  (): boolean => appStore.prefersReducedMotion
)
const isFailed = computed(
  (): boolean =>
    queueState.value === 'join failed' || queueState.value === 'leave failed'
)
const isJoined = computed((): boolean => queueState.value === 'joined')
</script>

<template>
  <QueueRing
    v-if="props.variant === 'large'"
    class="queue-ring"
    :class="{
      'queue-ring--pending': isQueuePending && !prefersReducedMotion,
      'queue-ring--error': isFailed && !prefersReducedMotion,
    }"
  />
  <div
    v-else
    class="mini"
    :class="{
      'mini--joined': isJoined,
      'mini--pending': isQueuePending,
      'mini--error': isFailed,
      'mini--animated': !prefersReducedMotion,
    }"
  >
    <div class="mini__ring" aria-hidden="true">
      <QueueRing class="mini__sparks" />
      <span class="mini__halo" />
      <span class="mini__dot" />
    </div>
    <TimeCounter
      v-if="isJoined"
      class="mini__time"
      :startedAt="inQueueSince ?? undefined"
    />
  </div>
</template>

<style lang="scss" scoped>
// joining and leaving states: the hand-drawn yellow ring spins and wobbles
// while the request is in flight
.queue-ring--pending :deep(path:first-child) {
  transform-box: view-box;
  transform-origin: 50% 50%;
  animation: ring-wobble 1.2s linear infinite;
}

@keyframes ring-wobble {
  0% {
    transform: rotate(0deg) scale(1.03, 0.97);
  }
  25% {
    transform: rotate(90deg) scale(0.97, 1.03);
  }
  50% {
    transform: rotate(180deg) scale(1.03, 0.97);
  }
  75% {
    transform: rotate(270deg) scale(0.97, 1.03);
  }
  100% {
    transform: rotate(360deg) scale(1.03, 0.97);
  }
}

// a join or leave request failed: the ring shakes along with the button
.queue-ring--error :deep(path:first-child) {
  //@TODO test me
  // the button shakes 4px; scale that to the SVG's viewBox units
  --shake-distance: calc(4px * 168 / 118);
  animation: shake 0.5s ease-out;
}

// scoped styles rename keyframes per component, so this can't share the
// button's shake keyframes in QueueButton.vue
@keyframes shake {
  15% {
    translate: var(--shake-distance) 0;
  }
  35% {
    translate: calc(var(--shake-distance) * -0.75) 0;
  }
  55% {
    translate: calc(var(--shake-distance) * 0.75) 0;
  }
  75% {
    translate: calc(var(--shake-distance) * -0.35) 0;
  }
}

// mini variant
.mini {
  // the dot follows the queue button's colors
  --dot-color: #{$c-secondary-grey};

  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;

  &--joined {
    --dot-color: #{$c-success-green};
  }

  &--pending {
    --dot-color: #{$c-default-grey};
  }

  &--error {
    --dot-color: #{$c-error-red};
  }
}

.mini__ring {
  position: relative;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
}

// keep only the sparks; the halo stands in for the yellow ring
.mini__sparks {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;

  :deep(path:first-child) {
    display: none;
  }

  // at this size the SVG's strokes scale down to under a pixel, so pin them
  :deep(path) {
    vector-effect: non-scaling-stroke;
    stroke-width: 2px;
  }

  :deep(circle) {
    r: 12;
  }
}

.mini__halo {
  position: absolute;
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  border: 1px solid var(--dot-color);
  border-radius: 50%;
  background-color: color-mix(in srgb, var(--dot-color) 12%, transparent);
  transition:
    border-color 0.2s,
    background-color 0.2s;
}

.mini__dot {
  position: relative;
  width: 14px;
  height: 14px;
  box-sizing: border-box;
  border: 2px solid $c-soft-black;
  border-radius: 50%;
  background-color: var(--dot-color);
  box-shadow: -1px 1px 0 $c-soft-black;
  transition: background-color 0.2s;
}

.mini__time {
  font-size: 12px;
  font-weight: $font-weight-bold;
  line-height: 1;
  color: $c-soft-black;
}

// joined: the halo pulses gently, like the queue button's radar
.mini--animated.mini--joined .mini__halo {
  animation: halo-pulse 2.4s ease-in-out infinite;
}

// joining or leaving: the halo pulses faster while the request is in flight
.mini--animated.mini--pending .mini__halo {
  animation: halo-pulse 1.2s ease-in-out infinite;
}

@keyframes halo-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.12);
  }
}

// a join or leave request failed: the dot and halo shake once
.mini--animated.mini--error .mini__ring {
  --shake-distance: 2px;
  animation: shake 0.5s ease-out;
}
</style>
