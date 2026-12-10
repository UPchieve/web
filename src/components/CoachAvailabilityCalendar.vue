<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { PastVolunteerAvailability } from '@/types/students'
import { dayjs } from '@/utils/time-utils'

const props = defineProps<{ availability: PastVolunteerAvailability }>()

const MINUTES_PER_DAY = 24 * 60
const HOUR_HEIGHT = 32
const now = ref(dayjs())
const timeline = ref<HTMLElement>()
const selectedDay = ref(0)
const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})
const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric' })
const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
})

const today = computed(() => now.value.startOf('day'))
const hours = Array.from({ length: 24 }, (_, hour) => hour)
const nowMinutes = computed(() => now.value.hour() * 60 + now.value.minute())
const days = computed(() =>
  Array.from({ length: 7 }, (_, offset) => {
    const date = today.value.add(offset, 'day')
    const nextDay = date.add(1, 'day')
    const blocks = props.availability.windows.flatMap((window) => {
      const start = dayjs(window.start)
      const end = dayjs(window.end)
      if (
        !end.isAfter(now.value) ||
        !end.isAfter(date) ||
        !start.isBefore(nextDay)
      ) {
        return []
      }

      const startsBeforeDay = start.isBefore(date)
      const endsAfterDay = !end.isBefore(nextDay)
      const startMinute = startsBeforeDay
        ? 0
        : start.hour() * 60 + start.minute()
      const endMinute = endsAfterDay
        ? MINUTES_PER_DAY
        : end.hour() * 60 + end.minute()

      return [
        {
          key: window.start,
          startMinute,
          endMinute: Math.max(endMinute, startMinute + 1),
          label: timeFormat.formatRange(
            (startsBeforeDay ? date : start).toDate(),
            (endsAfterDay ? nextDay : end).toDate()
          ),
        },
      ]
    })

    return {
      key: date.format('YYYY-MM-DD'),
      weekday: date.format('ddd'),
      date: date.format('MMM D'),
      dayOfMonth: date.date(),
      label: dateFormat.format(date.toDate()),
      blocks,
    }
  })
)

function selectDay(index: number) {
  selectedDay.value = index
  const firstBlock = days.value[index].blocks[0]
  const hour =
    index === 0
      ? now.value.hour()
      : Math.floor((firstBlock?.startMinute ?? 9 * 60) / 60)

  if (timeline.value) {
    timeline.value.scrollTop = Math.max(0, hour - 1) * HOUR_HEIGHT
  }
}

let timer: ReturnType<typeof setInterval>
onMounted(() => {
  const firstAvailableDay = days.value.findIndex((day) => day.blocks.length)
  selectDay(Math.max(0, firstAvailableDay))
  timer = setInterval(() => {
    now.value = dayjs()
  }, 60_000)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <section
    class="availability-calendar"
    aria-label="Coach’s upcoming availability"
  >
    <div class="availability-calendar__caption">
      <strong>Availability next 7 days</strong>
    </div>
    <div
      class="availability-calendar__day-picker"
      role="group"
      aria-label="Choose a day"
    >
      <button
        v-for="(day, index) in days"
        :key="day.key"
        type="button"
        :aria-label="
          day.blocks.length ? `${day.label}, shared hours` : day.label
        "
        :aria-pressed="selectedDay === index"
        @click="selectDay(index)"
      >
        <span>{{ day.weekday }}</span>
        <strong>{{ day.dayOfMonth }}</strong>
        <span
          v-if="day.blocks.length"
          class="availability-calendar__day-dot"
          aria-hidden="true"
        />
      </button>
    </div>
    <div
      ref="timeline"
      class="availability-calendar__scroll"
      tabindex="0"
      aria-label="Weekly availability grid"
    >
      <div
        class="availability-calendar__grid"
        :style="{ '--hour-height': `${HOUR_HEIGHT}px` }"
      >
        <div class="availability-calendar__header">
          <div />
          <div
            v-for="(day, index) in days"
            :key="day.key"
            class="availability-calendar__date"
            :class="{ 'availability-calendar__date--today': index === 0 }"
            :aria-current="index === 0 ? 'date' : undefined"
          >
            <span>{{ index === 0 ? 'Today' : day.weekday }}</span>
            <strong>{{ day.date }}</strong>
          </div>
        </div>
        <div class="availability-calendar__body">
          <div class="availability-calendar__times" aria-hidden="true">
            <span v-for="hour in hours" :key="hour">
              {{ hourFormat.format(today.hour(hour).toDate()) }}
            </span>
          </div>
          <ul
            v-for="(day, index) in days"
            :key="day.key"
            class="availability-calendar__day"
            :class="{
              'availability-calendar__day--selected': selectedDay === index,
            }"
            :aria-label="day.label"
          >
            <li
              v-for="block in day.blocks"
              :key="block.key"
              class="availability-calendar__block"
              data-testid="coach-availability-block"
              :style="{
                top: `${(block.startMinute / MINUTES_PER_DAY) * 100}%`,
                height: `${((block.endMinute - block.startMinute) / MINUTES_PER_DAY) * 100}%`,
              }"
              :title="block.label"
            >
              {{ block.label }}
            </li>
            <li
              v-if="index === 0"
              class="availability-calendar__now"
              data-testid="coach-availability-now"
              :style="{ top: `${(nowMinutes / MINUTES_PER_DAY) * 100}%` }"
              aria-hidden="true"
            />
            <li v-if="!day.blocks.length" class="availability-calendar__empty">
              No shared hours on this day
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.availability-calendar {
  overflow: hidden;
  border: 1px solid $c-border-grey;
  border-radius: 12px;
  background: white;
  color: $c-soft-black;

  &__caption {
    padding: 10px 12px;
    font-size: 13px;
  }

  &__scroll {
    overflow: auto;
    max-height: 360px;
    border-top: 1px solid $c-border-grey;
  }

  &__day-picker {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    padding: 4px;
    border-top: 1px solid $c-border-grey;

    button {
      display: grid;
      grid-template-rows: auto auto 4px;
      justify-items: center;
      gap: 2px;
      min-height: 44px;
      padding: 4px 0;
      border: 0;
      border-radius: 6px;
      background: white;
      color: $c-soft-black;
      font-size: 11px;
    }

    button[aria-pressed='true'] {
      background: $c-background-blue;
      color: $c-information-blue;
    }
  }

  &__day-dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: $c-information-blue;
  }

  &__body {
    display: grid;
    grid-template-columns: 50px minmax(0, 1fr);
  }

  &__header {
    display: none;
    position: sticky;
    top: 0;
    z-index: 2;
    background: white;
    border-bottom: 1px solid $c-border-grey;
  }

  &__date {
    display: grid;
    padding: 6px 2px;
    text-align: center;
    font-size: 12px;
    border-left: 1px solid $c-border-grey;

    &--today {
      background: $c-background-blue;
      color: $c-information-blue;
    }
  }

  &__times {
    display: grid;
    grid-auto-rows: var(--hour-height);
    padding-right: 5px;
    text-align: right;
    font-size: 11px;
  }

  &__day {
    display: none;
    position: relative;
    margin: 0;
    padding: 0;
    list-style: none;
    border-left: 1px solid $c-border-grey;
    background: repeating-linear-gradient(
      to bottom,
      $c-border-grey 0 1px,
      transparent 1px var(--hour-height)
    );

    &--selected {
      display: block;
    }
  }

  &__empty {
    position: sticky;
    top: 0;
    padding: 8px;
    background: white;
    font-size: 12px;
  }

  &__block {
    position: absolute;
    inset-inline: 2px;
    overflow: hidden;
    padding: 2px 3px;
    border-radius: 4px;
    border-left: 3px solid $c-information-blue;
    background: $c-background-blue;
    color: $c-information-blue;
    font-size: 12px;
    line-height: 1.25;
  }

  &__now {
    position: absolute;
    inset-inline: 0;
    z-index: 1;
    border-top: 2px solid $c-error-red;

    &::before {
      content: '';
      position: absolute;
      width: 6px;
      height: 6px;
      top: -4px;
      border-radius: 50%;
      background: $c-error-red;
    }
  }

  @include breakpoint-above('medium') {
    &__grid {
      min-width: 540px;
    }

    &__day-picker,
    &__empty {
      display: none;
    }

    &__header,
    &__body {
      display: grid;
      grid-template-columns: 50px repeat(7, minmax(0, 1fr));
    }

    &__day {
      display: block;
    }

    &__block {
      font-size: 10px;
    }
  }
}
</style>
