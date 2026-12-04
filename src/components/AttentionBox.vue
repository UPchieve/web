<template>
  <div
    class="attention-box"
    :class="[notification.type, { 'is-urgent': isUrgent }]"
  >
    <component v-if="notification.icon" :is="notification.icon" class="icon" />
    <div v-if="notification.label" class="chip label">
      {{ notification.label }}
    </div>
    <div class="title">{{ notification.title }}</div>
    <div v-if="othersWaiting" class="chip">
      {{ othersWaiting }} more waiting
    </div>
    <div v-if="notification.description" class="description">
      {{ notification.description }}
    </div>
    <div v-if="hasActionFailed" class="error" role="alert">
      Something went wrong. Please try again.
    </div>
    <div v-if="notification.cta || notification.secondaryCta" class="footer">
      <spinner
        v-if="isActionPending"
        :container-width="24"
        :container-height="24"
        :width="24"
        :height="24"
        :thickness="3"
      />
      <large-button
        v-if="notification.secondaryCta"
        class="cta-secondary-action"
        variant="secondary"
        @click="clickSecondaryCta"
        :disabled="isActionPending"
        :showArrow="false"
        >{{ notification.secondaryCta.text }}
        <span v-if="notification.countdown" class="countdown"
          >{{ secondsLeft }}s</span
        ></large-button
      >
      <large-button
        v-if="notification.cta"
        class="cta-action"
        @click="clickCta"
        :disabled="isActionPending"
        primary
        :showArrow="false"
        >{{ notification.cta.text }}</large-button
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { EVENTS } from '@/consts'
import {
  useNotificationsStore,
  type Notification,
} from '@/stores/notifications'
import LargeButton from '@/components/LargeButton.vue'
import Spinner from '@/components/Spinner.vue'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'

const URGENT_SECONDS = 7

const props = defineProps<{
  notification: Readonly<Notification>
  othersWaiting?: number
}>()

const { remove } = useNotificationsStore()

let timeoutId: ReturnType<typeof setTimeout> | undefined
let intervalId: ReturnType<typeof setInterval> | undefined

function duration() {
  return props.notification.duration || 3000
}

const secondsLeft = ref(Math.ceil(duration() / 1000))
const isActionPending = ref(false)
const hasActionFailed = ref(false)

const isUrgent = computed(
  () => props.notification.countdown && secondsLeft.value < URGENT_SECONDS
)

function clickCta() {
  return runAction(props.notification.cta?.action)
}

function clickSecondaryCta() {
  return runAction(props.notification.secondaryCta?.action)
}

async function runAction(action?: () => void | Promise<void>) {
  if (isActionPending.value) return
  isActionPending.value = true
  hasActionFailed.value = false
  try {
    await action?.()
  } catch (error) {
    LoggerService.noticeError(error)
    hasActionFailed.value = true
    return
  } finally {
    isActionPending.value = false
  }
  close()
}

function close() {
  clearTimeout(timeoutId)
  remove(props.notification.id)
}

onMounted(() => {
  const endsAt = Date.now() + duration()
  timeoutId = setTimeout(() => {
    AnalyticsService.captureEvent(
      EVENTS.NOTIFICATION_AUTO_CLOSED_AFTER_DURATION_REACHED
    )
    props.notification.onExpire?.()
    remove(props.notification.id)
  }, duration())
  if (props.notification.countdown) {
    intervalId = setInterval(() => {
      secondsLeft.value = Math.ceil((endsAt - Date.now()) / 1000)
    }, 1000)
  }
})

onBeforeUnmount(() => {
  clearTimeout(timeoutId)
  clearInterval(intervalId)
})

defineExpose({ clickSecondaryCta })
</script>

<style lang="scss" scoped>
.attention-box {
  background: white;
  border: 2px solid $c-soft-black;
  border-radius: 16px;
  box-shadow: -6px 6px 0 $c-soft-black;
  pointer-events: auto;
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 4px 16px;
  padding: 20px;
}

.icon {
  grid-row: span 3;
  align-self: center;
  width: 52px;
  height: 52px;
}

.label {
  grid-column: 2/-1;
  justify-self: start;
  text-transform: uppercase;
}

.countdown {
  margin-left: 8px;
  font-weight: normal;
  opacity: 0.7;
}

.title {
  @include font-category('display-small');
  grid-column: 2;
}

.chip {
  @include font-category('caption');
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.05em;
  align-self: start;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 8%);
}

.description {
  @include font-category('body');
  color: $c-default-grey;
  grid-column: 2/-1;
}

.error {
  @include font-category('body');
  color: $c-error-red;
  grid-column: 2/-1;
}

.footer {
  grid-column: 1/-1;
  display: flex;
  justify-content: end;
  align-items: center;
  gap: 12px;
  margin-top: 36px;
}
.cta-action {
  background-color: $button-primary-bg;
  &:hover,
  &:active {
    background-color: $button-primary-bg-hover;
  }
}

.session-offer {
  --bg: #{$button-primary-bg};
  --fg: white;
  position: relative;
  background: var(--bg);
  color: var(--fg);

  &.is-urgent {
    --bg: #{$c-college};
    --fg: #{$c-soft-black};
  }

  .description {
    color: inherit;
  }

  .cta-secondary-action {
    background: rgb(0 0 0 / 10%);
    border-color: transparent;
    color: inherit;
  }

  .cta-action {
    background: var(--fg);
    color: var(--bg);
  }

  &.is-urgent .cta-action {
    color: white;
  }

  &::after {
    content: '';
    position: absolute;
    inset: -2px;
    border-radius: inherit;
    pointer-events: none;
    animation: flash 1.5s ease-out 2;
  }
}

.queue-check-in {
  background: $c-backdrop-warn;

  .cta-secondary-action {
    background: transparent;
  }
}

@keyframes flash {
  from {
    box-shadow: 0 0 0 0 white;
  }
  to {
    box-shadow: 0 0 0 24px rgb(255 255 255 / 0);
  }
}
</style>
