<template>
  <div class="calendar-container">
    <div class="calendar">
      <div class="header">
        <div class="instructions-container">
          <div class="header-title">Tell us when to text you!</div>
          <p class="instructions">
            The best way to help students is to wait on your dashboard for
            students who need help at any time you have 30 minutes free!
            However, to ensure we can match students' requests quickly even when
            there are no coaches waiting on the dashboard, we also send out text
            messages for requests that have not been picked up. You can help us
            ensure every student request gets matched by providing your
            availability below. You're not obligated to tutor every time we text
            you, but try and select times you're likely to want to help a
            student.
          </p>
        </div>
      </div>
      <CoachAvailabilitySharing
        :key="user.availabilityLastModifiedAt"
        :hasUnsavedHours="hasChangedSchedule || saveState === saveStates.SAVING"
      />
      <div v-if="hasUserSchedule">
        <div class="schedule-toolbar">
          <div class="tz-selector-container">
            <label for="availability-timezone">Time zone</label>
            <select
              id="availability-timezone"
              v-model="selectedTz"
              class="tz-selector"
              @change="tzChanged"
              data-testid="tz-selector"
              autocomplete="off"
            >
              <option v-for="tz in tzList" :key="tz" :value="tz">
                {{ tz }}
              </option>
            </select>
          </div>
          <large-button
            :class="saveButtonClass"
            type="button"
            data-testid="save-availability-button"
            @click="save()"
          >
            <span v-html="saveLabel"></span>
          </large-button>
        </div>
        <div v-if="hasWaitTimes" class="clock-explanation-container">
          <ClockIcon class="clock-explanation-icon" />
          <p class="clock-explanation">
            Times when students are currently waiting the longest for a
            tutor—try and include some of these if you can!
          </p>
        </div>
        <AvailabilityGrid
          :availability="availability"
          :waitTimes="waitTimes"
          @select="updateLocalAvailability"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'

import { isEmpty, isEqual } from 'lodash-es'
import { dayjs } from '@/utils/time-utils'

import AvailabilityGrid from '@/components/AvailabilityGrid/index.vue'
import LargeButton from '@/components/LargeButton.vue'
import ClockIcon from '@/assets/clock.svg'

import CalendarService from '@/services/CalendarService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { HOURS } from '@/constants/availability'
import type {
  Availability,
  DAYS,
  HeatMap,
  HOURS as Hour,
} from '@/types/availability'
import CoachAvailabilitySharing from '@/components/CoachAvailabilitySharing.vue'

type Schedule<T> = Partial<Record<DAYS, Record<Hour, T>>>

const saveStates = {
  SAVED: 'saved',
  UNSAVED: 'unsaved',
  ERROR: 'error',
  SAVING: 'saving',
} as const
type SaveState = (typeof saveStates)[keyof typeof saveStates]

const succWeekday: Record<DAYS, DAYS> = {
  Sunday: 'Monday',
  Monday: 'Tuesday',
  Tuesday: 'Wednesday',
  Wednesday: 'Thursday',
  Thursday: 'Friday',
  Friday: 'Saturday',
  Saturday: 'Sunday',
}
const predWeekday: Record<DAYS, DAYS> = {
  Sunday: 'Saturday',
  Monday: 'Sunday',
  Tuesday: 'Monday',
  Wednesday: 'Tuesday',
  Thursday: 'Wednesday',
  Friday: 'Thursday',
  Saturday: 'Friday',
}

const { user } = storeToRefs(useUserStore())
const { addToUser } = useUserStore()

const waitTimes = ref<Partial<HeatMap>>({})
const availability = ref<Partial<Availability>>({})
const tzList = Intl.supportedValuesOf('timeZone')
const selectedTz = ref('')
const saveState = ref<SaveState>(saveStates.UNSAVED)

const saveButtonClass = computed(() => [
  'save-button',
  'save-button--' + saveState.value,
])
const saveLabel = computed(() => {
  switch (saveState.value) {
    case saveStates.SAVED:
      return 'Saved &#x2714;'
    case saveStates.SAVING:
      return 'Saving...'
    default:
      return 'Save'
  }
})
const hasUserSchedule = computed(() => !isEmpty(availability.value))
const hasWaitTimes = computed(() => !isEmpty(waitTimes.value))
const hasChangedSchedule = computed(() => {
  const estUtcOffset = dayjs.tz(Date.now(), 'America/New_York').utcOffset()
  const userUtcOffset = dayjs.tz(Date.now(), selectedTz.value).utcOffset()
  const offset = (userUtcOffset - estUtcOffset) / 60

  return (
    !isEqual(
      availability.value,
      convertAvailability(user.value.availability, offset)
    ) || selectedTz.value !== user.value.timezone
  )
})

initScheduleData()
initWaitTimeData()

function tzChanged() {
  updateLocalWaitTimes()
  someThingChanged()
}

function updateLocalAvailability(payload: { day: DAYS; hour: Hour }) {
  const day = availability.value[payload.day]
  if (!day) throw new TypeError(`No availability for ${payload.day}`)
  day[payload.hour] = !day[payload.hour]
  someThingChanged()
}

async function updateLocalWaitTimes() {
  const originalWaitTimes = await CalendarService.getWaitTimes()
  const userUtcOffset = dayjs.tz(Date.now(), selectedTz.value).utcOffset()
  const offset = userUtcOffset / 60
  waitTimes.value = convertAvailability(originalWaitTimes, offset)
}

function someThingChanged() {
  saveState.value = saveStates.UNSAVED
}

function initScheduleData() {
  const userTimezone = user.value.timezone
  const hasValidTimezone = userTimezone && tzList.includes(userTimezone)
  selectedTz.value = hasValidTimezone ? userTimezone : dayjs.tz.guess()

  const estUtcOffset = dayjs.tz(Date.now(), 'America/New_York').utcOffset()
  const userUtcOffset = dayjs.tz(Date.now(), selectedTz.value).utcOffset()
  const offset = (userUtcOffset - estUtcOffset) / 60
  availability.value = convertAvailability(user.value.availability, offset)
}

async function initWaitTimeData() {
  const userTimezone = user.value.timezone
  const hasValidTimezone = userTimezone && tzList.includes(userTimezone)
  selectedTz.value = hasValidTimezone ? userTimezone : dayjs.tz.guess()

  await updateLocalWaitTimes()
}

function convertAMPMtoTwentyFourHrs(hour: Hour) {
  const hourRegex = /^(\d{1,2})([ap])$/
  // capture the hour and the 'a/p' string
  const match = hour.match(hourRegex)
  if (!match) throw new TypeError(`Invalid hour ${hour}`)
  const [, hr, apm] = match

  if (apm === 'a') {
    if (hr === '12') {
      return 0
    }
    return parseInt(hr)
  }
  if (hr === '12') {
    return 12
  }
  return parseInt(hr) + 12
}

function convertTwentyFourHrsToAMPM(hour: number) {
  return HOURS[hour]
}

function keysOf<K extends string>(obj?: Partial<Record<K, unknown>>) {
  // Object.keys types as string[]; callers pass objects keyed by K
  return Object.keys(obj ?? {}) as K[]
}

/** Convert an availability to another timezone offset from America/New_York. */
function convertAvailability<T>(
  availability: Schedule<T> = {},
  rawOffset: number
): Schedule<T> {
  // Round down fractional offsets
  const offset = Math.floor(rawOffset)

  const convertedAvailability: Partial<
    Record<DAYS, Partial<Record<Hour, T | false>>>
  > = {}
  for (const day of keysOf(availability)) {
    const times = availability[day]
    if (!times) continue
    const convertedDay: Partial<Record<Hour, T | false>> = {}
    for (const time of keysOf(times)) {
      convertedDay[time] = false
    }
    convertedAvailability[day] = convertedDay
  }
  for (const day of keysOf(availability)) {
    const times = availability[day]
    if (!times) continue
    for (const time of keysOf(times)) {
      let newDay = day
      const numericHour = convertAMPMtoTwentyFourHrs(time)
      let newHour = numericHour + offset
      if (newHour >= 24) {
        newHour -= 24
        newDay = succWeekday[day]
      } else if (newHour < 0) {
        newHour += 24
        newDay = predWeekday[day]
      }
      const target = convertedAvailability[newDay]
      if (!target) throw new TypeError(`No availability for ${newDay}`)
      target[convertTwentyFourHrsToAMPM(newHour)] = times[time]
    }
  }
  // Only the input's keys are filled; the `false` seed stands in for T.
  return convertedAvailability as Schedule<T>
}

function save() {
  saveState.value = saveStates.SAVING
  // Do not send a request to the server if there are no actual changes
  if (!hasChangedSchedule.value) {
    saveState.value = saveStates.SAVED
    return
  }
  const estUtcOffset = dayjs.tz(Date.now(), 'America/New_York').utcOffset()
  const userUtcOffset = dayjs.tz(Date.now(), selectedTz.value).utcOffset()
  // Invert the rounded display offset so saving and loading are symmetric.
  const offset = -Math.floor((userUtcOffset - estUtcOffset) / 60)
  // Save is only reachable once hasUserSchedule, so every day is present.
  CalendarService.updateSchedule(
    convertAvailability(availability.value, offset) as Availability,
    selectedTz.value
  ).then(() => {
    saveState.value = saveStates.SAVED
    AnalyticsService.captureEvent(EVENTS.AVAILABILITY_UPDATED, {
      event: EVENTS.AVAILABILITY_UPDATED,
    })

    addToUser({
      availabilityLastModifiedAt: new Date().toISOString(),
    })
  })
}
</script>

<style lang="scss" scoped>
.calendar-container {
  padding: 10px;

  @include breakpoint-above('medium') {
    padding: 40px;
  }
}

.calendar {
  background: #fff;
  border-radius: 8px;
  color: #343440;
  padding: 20px 15px;

  @include breakpoint-above('medium') {
    padding: 40px;
  }

  &__progress {
    color: $c-information-blue;
    &--step {
      font-weight: 600;
    }
  }
}

.header {
  display: flex;
  flex-direction: column;
}

.header-title {
  @include font-category('display-small');
}

.save-button {
  font-size: 16px;
  font-weight: 600;
  padding: 10px 24px;
  border-radius: 30px;
  color: #fff;
  border: none;
  margin-left: auto;

  &:hover {
    color: #000;
  }

  &--unsaved {
    background: $c-success-green;
  }

  &--saved {
    background: $c-secondary-grey;
  }

  &--error {
    background: $c-error-red !important;
  }

  &--saving {
    background: $c-disabled-grey;
  }
}

input[type='checkbox'] {
  position: absolute;
  display: block;
  opacity: 0;
  width: 100px;
  height: 40px;
}

label {
  width: 100px;
  height: 40px;
  margin: 0;
}

input[type='checkbox']:checked + label {
  background-color: rgba(22, 210, 170, 0.5);
}

.tz-selector-container {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;

  label {
    width: auto;
    height: auto;
  }
}

.tz-selector {
  background-color: white;
  border: 1px solid $c-secondary-grey;
}

.instructions-container {
  text-align: left;
}

.instructions {
  font-size: 16px;
  color: $c-secondary-grey;
  margin: 15px 0;

  &-set-up {
    font-weight: 600;
  }
}

.schedule-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.clock-explanation-container {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.clock-explanation {
  text-align: left;
  font-size: 14px;
  margin: 15px 0;
}

.clock-explanation-icon {
  background: none;
  min-width: 20px;
  min-height: 20px;
  margin-right: 10px;
}

@media screen and (max-width: #{get-app-sidebar-width("medium") + 960px}) {
  .calendar-container {
    width: 100%;
    @each $key, $value in $app-sidebar-width-map {
      @if map-get($breakpoint-map, $key) {
        @include breakpoint-above($key) {
          width: calc(100% - #{$value});
        }
      }
    }
    position: absolute;
    overflow-x: hidden;
  }

  input[type='checkbox'] {
    position: relative;
    margin-top: 0;
    margin-bottom: -40px;
  }
}

@media screen and (max-width: get-breakpoint('medium')) {
  .btn {
    padding-top: 0em !important;
    padding-bottom: 0em !important;
  }
}
</style>
