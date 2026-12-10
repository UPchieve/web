<script setup lang="ts">
import { computed, ref } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import CoachAvailabilityCalendar from '@/components/CoachAvailabilityCalendar.vue'
import type { PastVolunteerAvailability } from '@/types/students'
import { dayjs } from '@/utils/time-utils'

const props = defineProps<{
  volunteerId: string
  availability: PastVolunteerAvailability
}>()
const disclosure = ref<HTMLDetailsElement>()
const weeklyHoursOpen = ref(false)

function onWeeklyHoursOpen() {
  if (disclosure.value?.open) return
  AnalyticsService.captureEvent(EVENTS.STUDENT_OPENED_COACH_WEEKLY_HOURS, {
    volunteerId: props.volunteerId,
  })
}

function closeHours() {
  if (disclosure.value) {
    disclosure.value.open = false
  }
}

onClickOutside(disclosure, closeHours)

const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
})
const nextAvailability = computed(() => {
  const now = dayjs()
  const nextWindow = props.availability.windows.find(({ end }) =>
    dayjs(end).isAfter(now)
  )
  if (!nextWindow) {
    return
  }

  const savedStart = dayjs(nextWindow.start)
  const today = now.startOf('day')
  const start = savedStart.isBefore(today) ? today : savedStart
  const end = dayjs(nextWindow.end)
  const day = start.isSame(now, 'day')
    ? 'Today'
    : start.isSame(now.add(1, 'day'), 'day')
      ? 'Tomorrow'
      : dateFormat.format(start.toDate())
  const formatter = start.isSame(end, 'day') ? timeFormat : dateTimeFormat
  return `${day}, ${formatter.formatRange(start.toDate(), end.toDate())}`
})
</script>

<template>
  <div
    v-if="nextAvailability"
    class="coach-availability"
    data-testid="coach-availability"
  >
    <p><strong>Next available:</strong> {{ nextAvailability }}</p>
    <details
      ref="disclosure"
      @keydown.esc.stop="closeHours"
      @toggle="weeklyHoursOpen = !!disclosure?.open"
    >
      <summary @click="onWeeklyHoursOpen">See weekly hours</summary>
      <CoachAvailabilityCalendar
        v-if="weeklyHoursOpen"
        class="coach-availability__week"
        :availability="availability"
      />
    </details>
  </div>
</template>

<style scoped lang="scss">
.coach-availability {
  font-size: 14px;

  p {
    margin: 0;
  }
  summary {
    width: fit-content;
    cursor: pointer;
    color: $c-information-blue;
    text-decoration: underline;
  }

  &__week {
    margin: 6px 0 0;
  }

  @include breakpoint-above('medium') {
    &__week {
      position: absolute;
      inset-inline: 12px;
      z-index: 9;
      width: auto;
      max-width: 680px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    }
  }
}
</style>
