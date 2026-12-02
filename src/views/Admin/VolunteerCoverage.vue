<template>
  <div class="volunteer-coverage">
    <div class="header">Volunteer Coverage</div>
    <div class="wrap-container">
      <div class="container-metric">
        <div class="subheader-metric">
          # hours w/ less than
          <form autocomplete="off">
            <input
              v-model.number="lessThan"
              data-testid="less-than-input"
              placeholder="number"
              class="input"
              type="number"
              :style="{ '--rgb': lessThanColor }"
              autocomplete="off"
            />
          </form>
          volunteers
        </div>
        <div class="container-content" data-testid="less-than-hours">
          <div class="metrics-info">
            {{ ((100 / 168) * getNumHours(true)).toFixed(2) }}%
          </div>
          {{ getNumHours(true) }}hrs
        </div>
      </div>

      <div class="container-metric">
        <div class="subheader-metric">
          # hours w/ more than
          <input
            v-model.number="greaterThan"
            data-testid="greater-than-input"
            placeholder="number"
            class="input"
            type="number"
            :style="{ '--rgb': greaterThanColor }"
            autocomplete="off"
          />
          volunteers
        </div>
        <div class="container-content" data-testid="greater-than-hours">
          <div class="metrics-info">
            {{ ((100 / 168) * getNumHours(false)).toFixed(2) }}%
          </div>
          {{ getNumHours(false) }}hrs
        </div>
      </div>

      <div class="container">
        <div class="subheader-calendar">Coverage Map</div>
        <div class="container-content">
          <div class="subject-selecter">
            <FormSelect
              v-model="selected"
              name="subject"
              :options="allSubjectNames"
              @update:modelValue="getAvailability"
            />
          </div>
          <div v-show="selected" class="table-layout">
            <div class="subtable--days">
              <div
                class="cell--header--days"
                v-for="day in availabilityTable.daysOfWeek"
                :key="`${day}`"
              >
                {{ day }}
              </div>
            </div>
            <div class="subtable--times">
              <div
                class="cell--header--times"
                v-for="time in availabilityTable.timesOfDay"
                :key="`${time}`"
              >
                {{ time }}
              </div>
            </div>
            <div class="subtable--data">
              <div
                v-for="(cell, index) in availabilityTable.table"
                :key="`${index}`"
              >
                <div
                  class="cell--data"
                  data-testid="coverage-cell"
                  :style="{
                    '--rgb': getColor(cell),
                    '--hour': getGradient(cell),
                  }"
                >
                  {{ cell }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { storeToRefs } from 'pinia'
import UserService from '@/services/UserService'
import { isNetworkError } from '@/services/NetworkService'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import { useSubjectsStore } from '@/stores/subjects'
import type { AvailabilityAggregation } from '@upchieve/api-contracts/volunteers'

type FlatAvailability = Omit<AvailabilityAggregation, 'table'> & {
  table: number[]
}

// colors for calendar heat map
const mainColor = '255, 0, 0'
const lessThanColor = '255, 255, 0' // highlighting color for < metric
const greaterThanColor = '0, 255, 0' // highlighting color for > metric
const lessAndGreaterThanColor = '255, 0, 255' // highlighting color for intersection between < and >

const { allSubtopicNames: allSubjectNames } = storeToRefs(useSubjectsStore())

const errorMsg = ref('')
// user inputted values; v-model.number leaves an empty input as ''
const lessThan = ref<number | ''>('')
const greaterThan = ref<number | ''>('')
const selected = ref('algebraOne')
const availabilityTable = ref<Partial<FlatAvailability>>({})

getAvailability(selected.value)

/* Retrieves a 2d array with column and row headers. Each cell represents
    the number of volunteers available at that day and hour block who are certified
    in the "certifiedSubject". */
function getAvailability(certifiedSubject: string) {
  UserService.getVolunteersAvailability(certifiedSubject)
    .then((availability) => {
      //flattening table makes the implementation of css grid cleaner
      availabilityTable.value = {
        ...availability,
        table: availability.table.flat(),
      }
    })
    .catch((err: unknown) => {
      errorMsg.value =
        (isNetworkError(err) ? err.serverMessage : undefined) ??
        'Failed: Please try again.'
    })
}

/* Helper function that finds the total number of hours where the number of
    volunteers is less/greater than the inputted value. The boolean
    isLessThan represents if we are calculating for less than (true) or greater
    than (false)*/
function getNumHours(isLessThan: boolean) {
  const compareNumber = isLessThan ? lessThan.value : greaterThan.value
  const table = availabilityTable.value.table
  if (!table || compareNumber === '') return 0
  return table.reduce((totalHours, currentValue) => {
    if (
      (!isLessThan && currentValue > compareNumber) ||
      (isLessThan && currentValue < compareNumber)
    ) {
      return totalHours + 1
    }
    return totalHours
  }, 0)
}

/**
 * Helper function that gets the color of the cell based on
 * whether there are numbers in the lessThan or greaterThan
 * boxes
 */
function getColor(cell: number) {
  const isLess = lessThan.value !== '' && cell < lessThan.value
  const isGreater = greaterThan.value !== '' && cell > greaterThan.value
  //lessThan and greaterThan have an intersection
  if (isLess && isGreater) return lessAndGreaterThanColor
  if (isLess) return lessThanColor
  if (isGreater) return greaterThanColor
  return mainColor
}

/**
 * Helper function to convert table cell values into a percentage
 * that determines the opacity of the cell color. Does this by converting
 * the range between max # of volunteers and min # of volunteers in a week
 * into a range that is 20-70 (only want 20-70 because dont ever want
 * 0% or 100% opacity)
 */
function getGradient(cell: number) {
  const { min = NaN, max = NaN } = availabilityTable.value
  return 100 - (((cell - min) / (max - min)) * 70 + 20) + '%'
}
</script>

<style lang="scss" scoped>
.header {
  display: flex;
  padding: 30px;
  margin: 0;
  font-size: 24px;
  border-bottom: 0.5px solid #cccccf;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
  color: #343440;
}

.wrap-container {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  text-align: center;
}

.container {
  display: flex;
  flex-direction: column;
  margin: 1vw;
  &-metric {
    @extend .container;
    width: 170px;
  }
}

.subheader {
  font-weight: 600;
  justify-content: center;
  align-items: center;
  background-color: #e3f2fd;
  font-size: 20px;
  padding: 10px;
  &-metric {
    @extend .subheader;
    height: 150px;
  }
  &-calendar {
    @extend .subheader;
    height: 50px;
  }
}

.input {
  background-color: white;
  width: 100px;
  font-size: 15px;
  text-align: center;
  border-left-width: 10px;
  border-left-color: rgba(var(--rgb), 0.5);
}

.container-content {
  background-color: #f0f8fd;
  padding: 1vw;
}

.metrics-info {
  font-size: 40px;
}

.subject-selecter {
  background-color: white;
}

.table-layout {
  display: grid;
  grid-template-areas:
    '. days'
    'times data';
  grid-template-columns: auto 1fr;
}

.subtable {
  display: grid;
  grid-gap: 2px;
  &--days {
    @extend .subtable;
    grid-area: days;
    grid-template-columns: repeat(7, 1fr);
    grid-template-rows: 1fr;
    margin-top: 20px;
    margin-bottom: 5px;
  }
  &--times {
    @extend .subtable;
    grid-area: times;
    justify-content: right;
    grid-template-columns: min-content;
    grid-template-rows: repeat(24, 1fr);
    margin-right: 10px;
    grid-auto-flow: column;
  }
  &--data {
    @extend .subtable;
    grid-area: data;
    grid-template-columns: repeat(7, 1fr);
    grid-template-rows: repeat(24, 1fr);
    grid-auto-flow: column;
  }
}

.cell {
  color: #000;
  &--header {
    @extend .cell;
    font-weight: 500;
    overflow: hidden;
    margin: 0px;
  }
  &--data {
    @extend .cell;
    background-color: rgba(var(--rgb), (var(--hour)));
  }
}

@media only screen and (max-width: 800px) {
  .header {
    padding: 1em 20px 1em 3em !important;
  }
  .cell--header--days {
    visibility: hidden;
    width: 30px;

    &::first-letter {
      text-align: center;
      visibility: visible;
    }
  }
}
</style>
