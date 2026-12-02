<template>
  <div class="background-info">
    <div class="background-info__wrapper">
      <h1
        class="background-info__header"
        data-testid="background-information-header"
      >
        Background Information
      </h1>
      <div v-if="hasCompletedBackgroundInfo" class="complete">
        <p data-testid="bg-info-complete">
          Thank you for submitting your background information!<br />
        </p>
        <LargeButton
          variant="primary"
          data-testid="bg-info-complete-button"
          class="continue-onboarding-btn"
          :showArrow="false"
          @click="goToDashboard"
          >Continue Onboarding</LargeButton
        >
      </div>
      <form
        class="background-info__form"
        @submit="submitForm"
        v-else
        autocomplete="off"
      >
        <p data-testid="background-information-explainer">
          Please provide some basic background information so that we can learn
          more about you! Don't worry: this information will be kept private
          unless we receive your permission to share it.
        </p>

        <ol>
          <li v-if="signedUpWithGoogle" class="uc-form-col">
            <p>
              How did you hear about us?
              <span class="background-info__question-required">*</span>
            </p>
            <FormSelect
              data-testid="signupSourceField"
              name="signup-source"
              v-model="signupSourceId"
              :options="signupSourcesOptions"
              option-text-field="name"
              :is-required="true"
              :reduce="(option: StudentSignupSourcesPublic) => option.id"
            />
            <FormInput
              v-if="shouldShowOtherSignupInput"
              class="uc-column"
              name="otherSignupSource"
              testid="otherSignupSource"
              v-model="otherSignupSource"
              placeholder="Tell us where you heard about us!"
              autofocus
            />
          </li>

          <li class="uc-form-col">
            <p data-testid="question-where-do-you-live">
              Where do you currently live?<span
                class="background-info__question-required"
                >*</span
              >
            </p>

            <label class="uc-form-label location-label"
              >Country<span class="background-info__question-required"
                >*</span
              ></label
            >
            <FormSearchableSelect
              name="country-select"
              class="location-input"
              v-model="country"
              :options="COUNTRIES"
              data-testid="location-input"
              :is-required="true"
            />
            <template v-if="isUnitedStatesSelected">
              <label class="uc-form-label location-label"
                >State<span class="background-info__question-required"
                  >*</span
                ></label
              >
              <FormSearchableSelect
                class="location-input"
                name="state-select"
                id="state"
                v-model="state"
                :options="STATES"
                :searchable="true"
                data-testid="state-select"
                :is-required="true"
              />
            </template>
            <template v-if="country">
              <FormInput
                name="city"
                testid="city-input"
                v-model="city"
                placeholder="Enter a city..."
                class="location-input slotted-label-input"
              >
                <template #label>
                  City<span class="background-info__question-required">*</span>
                </template>
              </FormInput>
            </template>
            <p v-if="showInputErrors" class="error">
              Please fill out these fields.
            </p>
          </li>

          <li class="uc-form-col">
            <p data-testid="question-i-am-currently">
              I am currently...<span class="background-info__question-required"
                >*</span
              >
            </p>
            <p class="background-info__question-description">
              Select all that apply.
            </p>
            <p v-if="showInputErrors && occupations.length === 0" class="error">
              Please fill out this field.
            </p>
            <FormCheckBox
              v-for="option in VolunteerOccupations"
              :key="option"
              :name="option"
              :label="option"
              :model-value="isOccupationSelected(option)"
              :is-required="false"
              :data-testid="option"
              @update:model-value="updateOccupation(option, $event)"
            />
            <template v-if="isInHighSchool">
              <p
                data-testid="grade-level-question"
                class="uc-form-label occupations-label"
              >
                What grade will you be in during the
                {{ getAcademicYear().asString }} academic year?<span
                  class="background-info__question-required"
                  >*</span
                >
              </p>
              <GradeLevelSelect
                v-model="gradeLevel"
                placeholder="Grade level"
                :label="'Grade level'"
              />
            </template>
            <template v-if="shouldShowSchoolField">
              <label class="uc-form-label occupations-label" for="school">
                What high school do you currently attend?<span
                  class="background-info__question-required"
                  >*</span
                >
              </label>
              <FormSchoolSearch
                :is-required="true"
                :allowCannotFindSchool="true"
                startSearchEvent=""
                cannotFindSchoolEvent=""
                selectedEvent=""
                :defaultValue="profileSchoolName"
                v-model="highSchoolId"
                v-model:cannotFindSchool="cannotFindHighSchool"
              />
            </template>
            <p
              v-else-if="shouldShowStudentSchoolNote"
              data-testid="school-set-from-student-account"
              class="background-info__question-description"
            >
              We already have your school on file from your student account.
            </p>

            <template v-if="isCollegeEducated">
              <FormInput
                name="college"
                v-model="college"
                placeholder="Enter a college..."
                class="occupations-input slotted-label-input"
              >
                <template #label>
                  What college/university do you currently attend?<span
                    class="background-info__question-required"
                    >*</span
                  >
                </template>
              </FormInput>
            </template>

            <template v-if="isWorking">
              <FormInput
                name="company"
                v-model="company"
                placeholder="Enter your company..."
                class="occupations-input slotted-label-input"
              >
                <template #label>
                  What company do you currently work at?<span
                    class="background-info__question-required"
                    >*</span
                  >
                </template>
              </FormInput>
            </template>
          </li>

          <li class="uc-form-col">
            <p data-testid="question-linkedin-profile">
              If you have one, please provide us with a link to your LinkedIn
              profile.
            </p>
            <p class="background-info__question-description">(optional)</p>

            <FormInput
              name="linkedin"
              testid="linked-in-input"
              v-model="linkedInUrl"
              placeholder="https://www.linkedin.com/in/yourname"
              :is-required="false"
              :pattern="linkedInUrlPattern.source"
              class="linkedin-input"
            />
            <p v-if="!isValidLinkedInUrl" class="error">
              Your url should be in this format:
              https://www.linkedin.com/in/yourname
            </p>
          </li>

          <li v-if="signedUpWithGoogle" class="uc-form-col">
            <label for="phoneNumber" class="uc-form-label"
              >Cell Phone Number<span class="background-info__question-required"
                >*</span
              ></label
            >
            <maz-phone-number-input
              id="phoneNumber"
              data-testid="phoneNumberField"
              class="phone-input"
              :required="true"
              show-code-on-list
              @update="onPhoneInputUpdate"
              v-model="phoneNumber"
            />
            <p class="uc-form-subtext">
              UPchieve notifies volunteers of incoming student requests via
              text. You can customize when you receive requests.
            </p>
          </li>
        </ol>
        <p
          class="error form-error"
          data-testid="background-info-form-error"
          v-if="formError"
        >
          {{ formError }}
        </p>
        <button
          class="uc-form-button submit-btn"
          type="submit"
          :disabled="invalidForm()"
          data-testid="submit-bg-info"
        >
          Submit
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeMount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { COUNTRIES, STATES, EVENTS } from '@/consts'
import LoggerService from '@/services/LoggerService'
import LargeButton from '@/components/LargeButton.vue'
import { backOff } from 'exponential-backoff'
import MazPhoneNumberInput, {
  type Results,
} from 'maz-ui/components/MazPhoneNumberInput'
import { isEmpty } from 'lodash-es'
import { VolunteerOccupations } from '@/services/VolunteerService'
import FormSearchableSelect from '@/components/FormInputs/FormSearchableSelect.vue'
import GradeLevelSelect from '@/components/GradeLevelSelect.vue'
import { getAcademicYear } from '@/utils/academic-year'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormInput from '@/components/FormInput.vue'
import type { StudentSignupSourcesPublic } from '@upchieve/api-contracts/eligibility'

const router = useRouter()
const userStore = useUserStore()
const { user, isStudentVolunteer, hasExistingStudentSchool } =
  storeToRefs(userStore)
const { addToUser } = userStore

const {
  occupation: storedOccupation,
  gradeLevel: storedGradeLevel,
  schoolId,
} = user.value

const showInputErrors = ref(false)
const formError = ref('')
const occupations = ref<string[]>([...(storedOccupation ?? [])])
const linkedInUrl = ref('')
const wasSubmitted = ref(false)
const country = ref('')
const state = ref('')
const city = ref('')
const college = ref('')
const company = ref('')
const highSchoolId = ref<string | null>(schoolId ?? null)
const cannotFindHighSchool = ref(false)
const signupSourceId = ref<number | string>('')
const signupSourcesOptions = ref<StudentSignupSourcesPublic[]>([])
const otherSignupSource = ref('')
const isLoadingSignupSources = ref(false)
const phoneInputData = ref<Results | null>(null)
const phoneNumber = ref('')
const gradeLevel = ref<string>(storedGradeLevel ?? '')

onBeforeMount(getSignupSources)

const isInHighSchool = computed(() =>
  occupations.value.includes(VolunteerOccupations.HIGH_SCHOOL_STUDENT)
)
const hasCompletedBackgroundInfo = computed(
  () =>
    Object.hasOwn(user.value, 'occupation') &&
    user.value.occupation.length > 0 &&
    Object.hasOwn(user.value, 'country') &&
    user.value.country.length > 0
)
const isUnitedStatesSelected = computed(
  () => country.value === 'United States of America'
)
const isUsHighSchooler = computed(
  () => isInHighSchool.value && isUnitedStatesSelected.value
)
const shouldShowSchoolField = computed(
  () => isUsHighSchooler.value && !hasExistingStudentSchool.value
)
const shouldShowStudentSchoolNote = computed(
  () => isUsHighSchooler.value && hasExistingStudentSchool.value
)
const linkedInUrlPattern = /https?:\/\/(www\.)?linkedin\.com.*\/in\/.{1,}$/
const isValidLinkedInUrl = computed(() => {
  if (!linkedInUrl.value) return true
  return linkedInUrlPattern.test(linkedInUrl.value)
})
const isCollegeEducated = computed(
  () =>
    occupations.value.includes('An undergraduate student') ||
    occupations.value.includes('A graduate student')
)
const isWorking = computed(
  () =>
    (occupations.value.includes(VolunteerOccupations.WORKING_FULL_TIME) ||
      occupations.value.includes(VolunteerOccupations.WORKING_PART_TIME)) &&
    !user.value.volunteerPartnerOrg
)
const shouldShowOtherSignupInput = computed(() => {
  if (isLoadingSignupSources.value || !signupSourcesOptions.value) {
    return false
  }
  const otherOption = signupSourcesOptions.value.find((s) => s.name === 'Other')
  return otherOption?.id === signupSourceId.value
})
const profileSchoolName = computed<string>(() => user.value.schoolName ?? '')
const signedUpWithGoogle = computed(() => !isEmpty(user.value.issuers))

// v-if unmounts the school field, so the values it drives are reset here to
// match what the search box shows when it mounts again
watch(shouldShowSchoolField, (shows) => {
  if (!shows) {
    highSchoolId.value = user.value.schoolId ?? null
    cannotFindHighSchool.value = false
  }
})

function isOccupationSelected(occupation: string) {
  return occupations.value.includes(occupation)
}

function updateOccupation(occupation: string, selected: boolean) {
  occupations.value = selected
    ? [...occupations.value, occupation]
    : occupations.value.filter(
        (selectedOccupation) => selectedOccupation !== occupation
      )
}

function goToDashboard() {
  router.push('/dashboard')
}

function onPhoneInputUpdate(newData: Results) {
  phoneInputData.value = newData
}

async function getSignupSources() {
  isLoadingSignupSources.value = true
  try {
    const response = await backOff(() =>
      NetworkService.getStudentSignupSources()
    )
    let allSources = response.signupSources
    if (!allSources) throw new TypeError('signupSources missing from response')

    // volunteer sources drop School/Teacher and replace Friend/Classmate with Friend
    allSources = allSources
      .filter((source) => source.name !== 'School / Teacher')
      .map((source) => {
        if (source.name === 'Friend / Classmate') {
          source.name = 'Friend'
        }
        return source
      })

    signupSourcesOptions.value = allSources
  } catch (err) {
    LoggerService.noticeError(err)
  } finally {
    isLoadingSignupSources.value = false
  }
}

async function submitForm(event: Event) {
  event.preventDefault()

  showInputErrors.value = false
  formError.value = ''

  if (wasSubmitted.value) return
  if (invalidForm()) {
    showInputErrors.value = true
    formError.value = 'Please answer the required fields above.'
    return
  }
  wasSubmitted.value = true

  const data = {
    occupation: occupations.value,
    linkedInUrl: linkedInUrl.value,
    country: country.value,
    state: isUnitedStatesSelected.value ? state.value : '',
    city: city.value,
    college: college.value,
    company: company.value,
    phoneNumber: phoneNumber.value,
    signupSourceId: signupSourceId.value,
    otherSignupSource: otherSignupSource.value,
    gradeLevel: isInHighSchool.value ? gradeLevel.value : undefined, // only send up if HS occupation remains selected
    highSchoolId: shouldShowSchoolField.value ? highSchoolId.value : undefined,
  }

  try {
    await NetworkService.addBackgroundInfo(data)
    AnalyticsService.captureEvent(EVENTS.BACKGROUND_INFORMATION_COMPLETED, {
      event: EVENTS.BACKGROUND_INFORMATION_COMPLETED,
    })
    if (isStudentVolunteer.value)
      AnalyticsService.captureEvent(
        EVENTS.ROLE_SWITCHING_USER_COMPLETED_BACKGROUND_INFO_FORM
      )

    // mandatory fields: occupation, country / state / city
    // update is a subset of mandatory fields
    const update = {
      occupation: data.occupation,
      country: data.country,
      gradeLevel: data.gradeLevel ?? user.value.gradeLevel ?? '',
    }
    addToUser(update)
  } catch (error) {
    LoggerService.noticeError(error)
    // Rebuild axios's status text so PostHog never gets NetworkError's server message (free text can carry PII).
    let errorText: string | undefined
    if (isNetworkError(error) && error.status) {
      errorText = `Request failed with status code ${error.status}`
    } else if (error instanceof Error) {
      errorText = error.message
    }
    AnalyticsService.captureEvent(EVENTS.BACKGROUND_INFORMATION_ERROR, {
      error: errorText,
    })
    formError.value = 'Sorry, we had some trouble saving your information.'
    wasSubmitted.value = false
  }
}

function invalidForm() {
  return (
    occupations.value.length === 0 ||
    (signedUpWithGoogle.value &&
      (!phoneInputData.value?.isValid || !signupSourceId.value)) ||
    !country.value ||
    !city.value ||
    (isUnitedStatesSelected.value && !state.value) ||
    !isValidLinkedInUrl.value ||
    (isCollegeEducated.value && !college.value) ||
    (isWorking.value && !company.value) ||
    (isInHighSchool.value && !gradeLevel.value) ||
    (shouldShowOtherSignupInput.value && !otherSignupSource.value) ||
    (shouldShowSchoolField.value &&
      !highSchoolId.value &&
      !cannotFindHighSchool.value)
  )
}
</script>

<style lang="scss" scoped>
ol {
  padding-inline-start: 30px;
  @include breakpoint-above('medium') {
    padding-inline-start: 40px;
  }
}

.uc-form-checkbox {
  margin-bottom: 0.6em;

  :deep(.checkbox-label) {
    @include font-category('body');
  }
}

.uc-form-col {
  margin: 4em 0;
}

.uc-form-radio {
  margin-bottom: 0.6em;

  & label {
    margin-left: 15px;
  }
}

textarea {
  width: 100%;
  height: 80px;
}

.background-info {
  @include font-category('body');

  &__wrapper {
    max-width: 100%;
    background-color: #fff;
    border-radius: 8px;

    @include breakpoint-above('medium') {
      padding: 40px;
      max-width: 90%;
      margin: 15px 15px 55px 40px;
    }

    @include breakpoint-above('large') {
      max-width: 800px;
    }
  }

  &__header {
    margin: 0;
    text-align: left;
    font-weight: 500;
    padding: 40px 20px 20px 20px;
    @include font-category('display-small');

    @include breakpoint-above('medium') {
      padding: 20px;
    }
  }

  &__form {
    border-radius: 8px;
    padding: 20px;
    text-align: left;
    max-width: 95%;

    @include breakpoint-above('large') {
      max-width: 80%;
    }
  }

  &__question-description {
    @include font-category('helper-text');
    margin-top: 10px;
    color: $c-secondary-grey;
  }

  &__question-required {
    color: $c-error-red;
  }
}

.location-label,
.occupations-label {
  display: block;
  margin-top: 1.4em;
  margin-bottom: 0.5em;
}

.slotted-label-input {
  margin-top: 1.4em;

  :deep(label) {
    @include font-category('body');
    margin: 0 0 0.5em;
  }

  :deep(label:not(.error)) {
    color: inherit;
  }

  // line up text for the label and 'Required'
  :deep(.uc-row) {
    align-items: baseline;
  }
}

.linkedin-input,
.location-input,
.occupations-input {
  width: 90%;

  @include breakpoint-above('medium') {
    width: 80%;
  }
}

.submit-btn {
  width: 200px;
}

.error {
  color: $c-error-red;
}

.form-error {
  margin-bottom: 2em;
}

.question-row {
  overflow: hidden;
  width: 100%;
  display: inline-block;
  margin-bottom: 4em;

  @include breakpoint-above('medium') {
    width: 100%;
  }
}

.question-scroll-container {
  overflow-x: auto;
}

.position-wrapper {
  position: relative;
}

.mobile-pinned-questions-container {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  pointer-events: none;
}

.questions-container {
  padding: 1em;
  width: 100%;
  width: 100vw;

  @include breakpoint-above('medium') {
    width: 100%;
    padding: 4em;
  }
}

.questions-table {
  width: 100%;
  font-size: 13px;
  display: inline-block;

  @include breakpoint-above('large') {
    display: table;
    font-size: 15px;
  }
}

.radio-question-row:nth-child(even) {
  background: #f1f8fc;
}

.radio-question-row:nth-child(odd) {
  background: #e5f2fc;
}

.radio-question-row:nth-child(1) {
  background: white;
}

.radio-question-cell {
  width: 175px;
  padding: 1.4em 1.2em 1.6em 1em;

  &--shadow {
    box-shadow: 5px 0 5px -1px #e0e0e0;

    @media screen and (min-width: 620px) and (max-width: 770px) {
      box-shadow: none;
    }

    @include breakpoint-above('medium') {
      box-shadow: 5px 0 5px -1px #e0e0e0;
    }

    @include breakpoint-above('large') {
      box-shadow: none;
    }
  }
}

.radio-question-selection-title {
  display: table-cell;
  padding-left: 14px;
  padding-right: 14px;
  text-align: center;
  vertical-align: middle;
  padding-top: 8px;
  padding-bottom: 15px;

  &--hidden {
    visibility: hidden;
  }
}

.radio-question-selection-cell {
  text-align: center;
  vertical-align: middle;

  &--hidden {
    display: none;
  }
}

.mobile-remove {
  &--shadow {
    box-shadow: 5px 0 5px -1px #ffffff;

    @include breakpoint-above('medium') {
      box-shadow: none;
    }
  }
}

.complete {
  display: flex;
  flex-direction: column;
  padding: 1em;
  align-items: center;
  gap: 16px;

  .continue-onboarding-btn {
    width: fit-content;
    margin-top: 16px;
  }
}
</style>
