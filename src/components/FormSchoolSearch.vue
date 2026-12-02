<template>
  <div class="uc-form-element w-full">
    <div class="uc-row justify-between">
      <label
        :for="name"
        :class="{
          error: hasValidationError(),
        }"
        >{{ label }}</label
      >
      <div v-if="hasValidationError()" class="error-caption">
        {{ getValidationErrors() }}
      </div>
    </div>
    <autocomplete
      :id="name"
      :placeholder="placeholder"
      :search="autocompleteSchool"
      :get-result-value="getSchoolDisplayName"
      :default-value="
        cannotFindSchool
          ? getSchoolDisplayName({ cannotFindSchool: true })
          : defaultValue
      "
      :debounce-time="500"
      @submit="handleSelectSchool"
      @blur="onBlur"
      base-class="uc-form-autocomplete-input"
      :class="{
        'uc-form-autocomplete-input-invalid': hasValidationError(),
      }"
      :required="isRequired"
    >
      <template #result="{ result, props }">
        <li v-bind="props">
          <div v-if="result.name" id="ph-no-capture" class="result">
            {{ result.name }} ({{ result.city }}, {{ result.state }})
          </div>
          <div v-if="result.cannotFindSchool">
            <div
              v-if="allowCannotFindSchool"
              class="result"
              data-testid="cannot-find-school-option"
            >
              {{ CANNOT_FIND_SCHOOL_OPTION_TEXT }}
            </div>
            <a
              v-else-if="showCannotFindSchoolForm"
              target="_blank"
              href="https://upchieve.org/cant-find-school"
            >
              <div class="result">
                {{ CANNOT_FIND_SCHOOL_TEXT }}
              </div>
            </a>
            <slot name="cannotFindSchool" />
          </div>
        </li>
      </template>
    </autocomplete>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Autocomplete from '@trevoreyre/autocomplete-vue'
import { useVuelidate } from '@vuelidate/core'
import { helpers, requiredIf } from '@vuelidate/validators'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import type { SchoolPublic } from '@upchieve/api-contracts/eligibility'

type CannotFindSchoolItem = { cannotFindSchool: true }
type SchoolOption = SchoolPublic | CannotFindSchoolItem
type SelectedSchool = Partial<SchoolPublic> | CannotFindSchoolItem

const CANNOT_FIND_SCHOOL_TEXT = `Can't find your school?`
const CANNOT_FIND_SCHOOL_OPTION_TEXT = `I can't find my school`

const props = withDefaults(
  defineProps<{
    isRequired?: boolean
    label?: string
    name?: string
    placeholder?: string
    startSearchEvent?: string
    cannotFindSchoolEvent?: string
    showCannotFindSchoolForm?: boolean
    // Makes the "can't find my school" row a selectable option rather than a
    // link out to the eligibility form, which only applies to students.
    allowCannotFindSchool?: boolean
    selectedEvent?: string
    defaultValue?: string
    cannotFindSchool?: boolean
    // Typed text that was never picked leaves the box looking answered, so a
    // caller can say what is actually missing instead of a bare "Required".
    requiredMessage?: string
  }>(),
  {
    isRequired: true,
    label: 'School Name',
    name: 'school',
    placeholder: 'School Name',
    startSearchEvent: EVENTS.STUDENT_SEARCHED_SCHOOL,
    cannotFindSchoolEvent: EVENTS.STUDENT_CLICKED_CANT_FIND_SCHOOL,
    showCannotFindSchoolForm: true,
    allowCannotFindSchool: false,
    selectedEvent: EVENTS.STUDENT_SELECTED_SCHOOL,
    cannotFindSchool: false,
    requiredMessage: 'Required',
  }
)

const emit = defineEmits<{
  'update:modelValue': [schoolId: string | null]
  'update:cannotFindSchool': [cannotFindSchool: boolean]
  'selected-school-name': [schoolName: string]
}>()

// a preselected school satisfies the required check until the user searches again
const school = ref<SelectedSchool>(
  props.defaultValue ? { name: props.defaultValue } : {}
)
const hasStartedSearchingForSchool = ref(false)

const rules = computed(() => ({
  school: {
    required: helpers.withMessage(
      props.requiredMessage,
      requiredIf(props.isRequired)
    ),
  },
}))
const v$ = useVuelidate(rules, { school })

function hasValidationError() {
  return v$.value.$error
}
function getValidationErrors() {
  return v$.value.$errors.map((e) => e.$message).join(', ')
}

function isCannotFindSchoolItem(
  option: SelectedSchool
): option is CannotFindSchoolItem {
  return 'cannotFindSchool' in option
}

async function autocompleteSchool(input: string): Promise<SchoolOption[]> {
  school.value = {}
  // Searching again retracts whatever was selected before, including a
  // preselected school. Leaving the id behind lets a caller save a school
  // the box has stopped displaying.
  emit('update:modelValue', null)
  emit('update:cannotFindSchool', false)

  if (!hasStartedSearchingForSchool.value && props.startSearchEvent) {
    AnalyticsService.captureEvent(props.startSearchEvent)
  }
  hasStartedSearchingForSchool.value = true

  if (input.length < 3) return []

  const response = await NetworkService.searchSchool({ query: input })
  const schools: SchoolOption[] = response.results
  schools.push({ cannotFindSchool: true })
  return schools
}

function getSchoolDisplayName(option: SelectedSchool) {
  if (isCannotFindSchoolItem(option)) {
    return props.allowCannotFindSchool
      ? CANNOT_FIND_SCHOOL_OPTION_TEXT
      : undefined
  }
  return `${option.name} (${option.city}, ${option.state})`
}

function handleSelectSchool(selected: SchoolOption) {
  if (isCannotFindSchoolItem(selected)) {
    if (props.cannotFindSchoolEvent) {
      AnalyticsService.captureEvent(props.cannotFindSchoolEvent)
    }
    // the sentinel object is what satisfies this field's required check
    school.value = selected
    emit('update:modelValue', null)
    emit('update:cannotFindSchool', true)
    emit('selected-school-name', '')
    return
  }

  if (props.selectedEvent) {
    AnalyticsService.captureEvent(props.selectedEvent)
  }
  school.value = selected
  emit('update:modelValue', selected.id)
  emit('update:cannotFindSchool', false)
  emit('selected-school-name', selected.name)
}

function onBlur() {
  v$.value.school.$touch()
}
</script>
