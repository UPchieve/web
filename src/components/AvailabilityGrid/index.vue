<template>
  <div class="AvailabilityGrid">
    <div class="Column">
      <Cell
        class="Top Left TopLeft"
        :selectable="false"
        content="(Start Times)"
      />
      <Cell
        v-for="(value, hour) in timeRange"
        class="Left"
        :key="'label' + hour"
        :content="hour"
        :selectable="false"
      />
    </div>
    <div class="Column" v-for="(hours, day) in availability" :key="day">
      <Cell class="Top" :content="day" :selectable="false" />
      <Cell
        v-for="(value, hour) in hours"
        :key="day + hour"
        :selectable="true"
        :selected="value"
        :flagged="readWaitTime(day, hour) > threshold"
        @click="updateData(day, hour)"
        :data-testid="`${day.toLowerCase()}-${hour}`"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import Cell from './Cell.vue'
import type { Availability, DAYS, HeatMap, HOURS } from '@/types/availability'

const props = defineProps<{
  availability?: Partial<Availability>
  waitTimes?: Partial<HeatMap>
}>()

const emit = defineEmits<{
  select: [payload: { day: DAYS; hour: HOURS }]
}>()

const threshold = 15 * 60 * 1000
const timeRange = {
  '12 am': false,
  '1 am': false,
  '2 am': false,
  '3 am': false,
  '4 am': false,
  '5 am': false,
  '6 am': false,
  '7 am': false,
  '8 am': false,
  '9 am': false,
  '10 am': false,
  '11 am': false,
  '12 pm': false,
  '1 pm': false,
  '2 pm': false,
  '3 pm': false,
  '4 pm': false,
  '5 pm': false,
  '6 pm': false,
  '7 pm': false,
  '8 pm': false,
  '9 pm': false,
  '10 pm': false,
  '11 pm': false,
}

function updateData(day: DAYS, hour: HOURS) {
  emit('select', { day, hour })
}

function readWaitTime(day: DAYS, hour: HOURS): number {
  // if waitTime provided is empty or invalid then ignore it
  return props.waitTimes?.[day]?.[hour] ?? 0
}
</script>

<style lang="scss" scoped>
.AvailabilityGrid {
  padding: 40px 0 40px 0;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

@media screen and (max-width: #{get-app-sidebar-width("medium") + 960px}) {
  .AvailabilityGrid {
    overflow-x: scroll;
    justify-content: flex-start;
  }
}

.Column {
  display: flex;
  flex-direction: column;
}
.Top {
  border-top: none !important;
  align-items: center;
}
.Left {
  border-left: none !important;
  align-items: center;
}
.TopLeft {
  font-size: 11px;
  font-style: italic;
  align-items: end;
}
</style>
