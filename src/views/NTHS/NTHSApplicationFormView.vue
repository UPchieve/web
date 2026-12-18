<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useNthsStore } from '@/stores/nths'
import useVuelidate from '@vuelidate/core'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import FormSearchableSelect from '@/components/FormInputs/FormSearchableSelect.vue'
import FormInput from '@/components/FormInput.vue'
import FormTextArea from '@/components/FormTextArea.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormErrors from '@/components/FormErrors.vue'
import LargeButton from '@/components/LargeButton.vue'
import Loader from '@/components/Loader.vue'
import { getAcademicYear } from '@/utils/academic-year'
import { NTHS_ROUTES } from '@/views/NTHS/nths-route-helpers'
import {
  COUNTRIES,
  EVENTS,
  STATES_WITH_ABBREVIATIONS,
  US_COUNTRY,
} from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import stickerStar from '@/assets/nths/sticker-star.svg?url'
import {
  buildEmptyResponses,
  collectResponses,
  HIGH_SCHOOL_GRADES,
  NTHS_APPLICATION_QUESTIONS,
  NTHS_COMMITMENTS,
  NTHS_HEARD_ABOUT_OPTIONS,
  sanitizeNTHSApplicationDraft,
  type NTHSApplicationDraft,
  type NTHSApplicationResponses,
  type NTHSQuestion,
} from '@/services/NTHSApplicationService'
import {
  clearNTHSApplicationDraft,
  getNTHSApplicationDraft,
  setNTHSApplicationDraft,
} from '@/services/BrowserStorageService'

const router = useRouter()
const userStore = useUserStore()
const nths = useNthsStore()
const v = useVuelidate()

const step = ref<'school' | 'questions' | 'schoolHasChapter'>('school')
const isLoading = ref(true)
const isSubmitting = ref(false)
const isCheckingSchool = ref(false)
const error = ref<string>('')

const profileCountry = userStore.user?.country
const school = reactive({
  schoolId: null as string | null,
  cannotFindSchool: false,
  name: '',
  city: '',
  country: COUNTRIES.includes(profileCountry) ? profileCountry : US_COUNTRY,
  state: '',
  region: '',
  website: '',
})
const isSchoolInUS = computed(() => school.country === US_COUNTRY)
const gradeLevel = ref<string>(userStore.gradeLevel)
const heardAbout = ref('')

const userId: string | undefined = userStore.user?.id

const draft = sanitizeNTHSApplicationDraft(getNTHSApplicationDraft(userId))

const responses = reactive(buildEmptyResponses())

const { yearStart, yearEnd } = getAcademicYear()
const academicYear = `${yearStart}-${String(yearEnd).slice(-2)}`

const profileSchoolName = userStore.user?.schoolName ?? ''
// The autocomplete reads default-value only on mount, so this tracks what the
// search box shows for when Back remounts step one.
const selectedSchoolName = ref(draft ? draft.schoolName : profileSchoolName)

// The applicant must name a school one way or the other: the server rejects an
// application with neither, and a row with no school holds neither dedup index.
// Website stays optional, since a school too obscure for our data may be too
// obscure to have a site.
const hasSchool = computed(
  () =>
    !!school.schoolId ||
    (!!school.name.trim() &&
      !!school.city.trim() &&
      !!school.country &&
      (!isSchoolInUS.value || !!school.state))
)
const canLeaveSchoolStep = computed(
  () => hasSchool.value && HIGH_SCHOOL_GRADES.includes(gradeLevel.value)
)

// The dropdown labels read '11th grade'; the API and the server's own events
// use the bare GRADES value.
const submittedGradeLevel = computed(() => gradeLevel.value.split(' ')[0])

const formOpenedAt = Date.now()
let stepStartedAt = Date.now()

// $silentErrors covers fields the applicant has not touched yet, so the button
// stays disabled until every required answer and attestation is filled in.
const isQuestionsStepIncomplete = computed(
  () => v.value.$error || !!v.value.$silentErrors?.length
)

onMounted(async () => {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_FORM_VIEWED, {
    hadPrefilledSchool: !!profileSchoolName,
    hadGradeOnFile: !!gradeLevel.value,
  })
  try {
    // Submitting rewrites users_schools, so an untouched prefill has to resolve
    // to the same school it displays.
    if (draft) restoreDraft(draft)
    else if (profileSchoolName) school.schoolId = userStore.user.schoolId
    // currentGradeName is advanced by academic year, so a coach who signed up
    // as a freshman three years ago sees 12th rather than 9th. It is absent for
    // anyone with no grade on file, and College or Other for anyone past high
    // school, none of which match an option here.
    const preselected = HIGH_SCHOOL_GRADES.find(
      (grade) => grade.split(' ')[0] === gradeLevel.value
    )
    if (preselected) gradeLevel.value = preselected
  } catch {
    error.value = 'We could not load the application. Please try again.'
  } finally {
    isLoading.value = false
  }
  watch([school, gradeLevel, heardAbout, responses], saveDraft, { deep: true })
})

function restoreDraft(draft: NTHSApplicationDraft) {
  school.schoolId = draft.schoolId
  school.cannotFindSchool = draft.cannotFindSchool
  const { country, ...unlistedSchool } = draft.unlistedSchool
  Object.assign(school, unlistedSchool)
  if (country) school.country = country
  if (draft.gradeLevel) gradeLevel.value = draft.gradeLevel
  heardAbout.value = draft.heardAbout
  Object.assign(responses, draft.responses)
}

function saveDraft() {
  // fetchNthsData can learn of an application (say, from another tab) while
  // this form is open and clears the draft; saving would bring it back.
  if (nths.NTHSCandidateApplicationStatus) return
  setNTHSApplicationDraft(userId, {
    schoolId: school.schoolId,
    schoolName: school.schoolId ? selectedSchoolName.value : '',
    cannotFindSchool: school.cannotFindSchool,
    unlistedSchool: {
      name: school.name,
      city: school.city,
      country: school.country,
      state: school.state,
      region: school.region,
      website: school.website,
    },
    gradeLevel: gradeLevel.value,
    heardAbout: heardAbout.value,
    responses: { ...responses },
  })
}

async function continueFromSchool() {
  if (!canLeaveSchoolStep.value || isCheckingSchool.value) return
  error.value = ''
  if (school.schoolId) {
    isCheckingSchool.value = true
    try {
      // Straight to the API: the nths store feeds route guards, which must not
      // see a per-school answer.
      const { reasons } = await NetworkService.getNTHSApplicationEligibility(
        school.schoolId
      )
      if (reasons.includes('schoolHasChapter')) {
        AnalyticsService.captureEvent(
          EVENTS.NTHS_APPLICATION_SCHOOL_HAS_CHAPTER,
          { gradeLevel: submittedGradeLevel.value }
        )
        step.value = 'schoolHasChapter'
        return
      }
    } catch {
      error.value = 'We could not check your school. Please try again.'
      return
    } finally {
      isCheckingSchool.value = false
    }
  }
  goToQuestions()
}

function goToQuestions() {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_STEP_COMPLETED, {
    step: 'school',
    usedUnlistedSchool: !school.schoolId,
    gradeLevel: submittedGradeLevel.value,
    secondsOnStep: secondsSince(stepStartedAt),
  })
  stepStartedAt = Date.now()
  step.value = 'questions'
}

function cancel() {
  clearNTHSApplicationDraft(userId)
  router.replace(NTHS_ROUTES.apply)
}

function goBackToSchool() {
  error.value = ''
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_STEP_BACK, {
    secondsOnStep: secondsSince(stepStartedAt),
  })
  stepStartedAt = Date.now()
  step.value = 'school'
}

async function submit() {
  if (isQuestionsStepIncomplete.value || isSubmitting.value) return
  isSubmitting.value = true
  error.value = ''

  const collected = collectResponses(responses)
  if (heardAbout.value) {
    collected.howDidYouHear = heardAbout.value
  }
  const submitted = await postApplication(collected)
  if (!submitted) {
    isSubmitting.value = false
    return
  }

  // fetchNthsData clears the draft too, but the refresh below can fail.
  clearNTHSApplicationDraft(userId)

  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_SUBMITTED, {
    usedUnlistedSchool: !school.schoolId,
    gradeLevel: submittedGradeLevel.value,
    optionalQuestionsAnswered: answeredOptionalQuestions(collected),
    heardAbout: heardAbout.value || undefined,
    secondsFromFormOpen: secondsSince(formOpenedAt),
  })

  // The refresh below can fail; without this the guards still read the applicant
  // as eligible and send them back to the apply page.
  nths.setNTHSCandidateApplicationStatus('applied')

  try {
    // fetchUser blanks the user on failure, so fetch directly and let errors reach the catch.
    await Promise.all([
      nths.fetchNthsData(),
      NetworkService.user().then((res) => {
        if (res.user) {
          userStore.setUser(res.user)
        }
      }),
    ])
  } catch (err) {
    LoggerService.noticeError(err, 'Could not refresh NTHS data after applying')
  }
  router.replace('/groups/application-pending')
}

// Nothing after the POST belongs in here: the application already exists, so a
// later failure is not a failed submission.
async function postApplication(
  collected: NTHSApplicationResponses
): Promise<boolean> {
  try {
    const response = await NetworkService.submitNTHSApplication({
      schoolId: school.schoolId ?? undefined,
      unlistedSchool: school.schoolId
        ? undefined
        : {
            name: school.name.trim(),
            city: school.city.trim(),
            country: school.country,
            state: isSchoolInUS.value ? school.state : undefined,
            region: isSchoolInUS.value
              ? undefined
              : school.region.trim() || undefined,
            website: school.website.trim() || undefined,
          },
      gradeLevel: submittedGradeLevel.value,
      responses: collected,
    })
    return !!response.application
  } catch (err) {
    const networkError = isNetworkError(err) ? err : undefined
    const httpStatus = networkError?.status
    AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_SUBMIT_FAILED, {
      httpStatus,
      errorClass: submitErrorClass(httpStatus),
    })
    error.value =
      networkError?.serverMessage ??
      'We could not submit your application. Please try again.'
    return false
  }
}

function questionTestId(question: NTHSQuestion) {
  return `nths-question-${question.key}`
}

function secondsSince(startedAt: number) {
  return Math.round((Date.now() - startedAt) / 1000)
}

function questionAnsweredProperties(question: NTHSQuestion) {
  return {
    questionKey: question.key,
    questionType: question.type,
    answerLength: String(responses[question.key]).length,
  }
}

function answeredOptionalQuestions(collected: NTHSApplicationResponses) {
  return NTHS_APPLICATION_QUESTIONS.filter(
    (question) => question.isRequired === false && question.key in collected
  ).map((question) => question.key)
}

function submitErrorClass(httpStatus?: number) {
  if (!httpStatus) return 'network'
  if (httpStatus === 403) return 'ineligible'
  if (httpStatus === 409) return 'alreadyApplied'
  if (httpStatus === 422) return 'validation'
  if (httpStatus >= 500) return 'server'
  return 'unknown'
}
</script>

<template>
  <div class="page">
    <div class="container">
      <img
        v-if="!isLoading && step !== 'schoolHasChapter'"
        class="sticker"
        :src="stickerStar"
        alt=""
      />
      <loader v-if="isLoading" />
      <template v-else>
        <header v-if="step !== 'schoolHasChapter'" class="heading">
          <p class="eyebrow">
            {{ step === 'school' ? 'Step 1 of 2' : 'Step 2 of 2' }}
          </p>
          <h1 class="title">Start an NTHS chapter</h1>
          <p class="subtitle">
            {{
              step === 'school'
                ? 'A few quick questions first. Then the rest of the application.'
                : 'Takes about 10 minutes.'
            }}
          </p>
        </header>

        <FormErrors :errors="error ? [error] : []" />

        <section
          v-if="step === 'schoolHasChapter'"
          class="heading"
          data-testid="nths-school-has-chapter"
        >
          <h1 class="title">Your school already has an NTHS chapter</h1>
          <p>
            Good news: there's already an NTHS chapter at your school. Email
            <a
              href="mailto:support@upchieve.org"
              data-testid="nths-support-email"
              >support@upchieve.org</a
            >
            to get in touch with its president.
          </p>
          <div class="footer">
            <LargeButton
              variant="primary-blue"
              data-testid="nths-go-to-dashboard"
              :showArrow="false"
              @click="router.push('/dashboard')"
              >Go to dashboard</LargeButton
            >
          </div>
        </section>

        <form
          v-else-if="step === 'school'"
          data-testid="nths-school-step"
          @submit.prevent="continueFromSchool"
          autocomplete="off"
        >
          <p class="help">
            If you're in high school with a 3.0+ GPA you can apply to lead.
          </p>

          <FormSchoolSearch
            :allowCannotFindSchool="true"
            label="Your high school"
            placeholder="Begin typing"
            :isRequired="true"
            requiredMessage="Pick your school from the list"
            :defaultValue="selectedSchoolName"
            :startSearchEvent="EVENTS.NTHS_APPLICATION_SCHOOL_SEARCHED"
            :cannotFindSchoolEvent="EVENTS.NTHS_APPLICATION_CANNOT_FIND_SCHOOL"
            :selectedEvent="EVENTS.NTHS_APPLICATION_SCHOOL_SELECTED"
            v-model="school.schoolId"
            v-model:cannotFindSchool="school.cannotFindSchool"
            @selected-school-name="selectedSchoolName = $event"
          />

          <template v-if="school.cannotFindSchool">
            <p class="help">
              Tell us a bit more and we'll track down your school.
            </p>
            <FormInput
              v-model="school.name"
              :isRequired="true"
              name="school-name"
              label="What is your school called?"
              placeholder="Enter your school's full name"
            />
            <FormSearchableSelect
              v-model="school.country"
              name="school-country"
              :options="COUNTRIES"
              :isRequired="true"
              label="What country is it in?"
            />
            <FormSelect
              v-if="isSchoolInUS"
              v-model="school.state"
              name="school-state"
              :options="STATES_WITH_ABBREVIATIONS"
              optionTextField="label"
              :reduce="(option: { value: string }) => option.value"
              placeholder="State"
              label="What state is it in?"
            />
            <FormInput
              v-else
              v-model="school.region"
              :isRequired="false"
              name="school-region"
              :maxLength="200"
              label="State, province, or region (optional)"
            />
            <FormInput
              v-model="school.city"
              :isRequired="true"
              name="school-city"
              label="What city or town is it in?"
              placeholder="Enter the city"
            />
            <FormInput
              v-model="school.website"
              :isRequired="false"
              name="school-website"
              label="What is your school's website? (optional, but it helps us find your school)"
              placeholder="riversidehigh.org"
            />
          </template>

          <FormSelect
            v-model="gradeLevel"
            name="grade level"
            data-testid="nths-grade-select"
            :options="HIGH_SCHOOL_GRADES"
            placeholder="Choose from the list"
            :label="`Your grade this year (${academicYear})`"
          />

          <FormSelect
            v-model="heardAbout"
            name="heard-about"
            data-testid="nths-heard-about-select"
            :options="NTHS_HEARD_ABOUT_OPTIONS"
            placeholder="Choose from the list"
            label="How did you hear about NTHS?"
          />

          <div class="footer">
            <LargeButton
              variant="primary-blue"
              type="submit"
              :showArrow="false"
              :disabled="!canLeaveSchoolStep || isCheckingSchool"
              data-testid="nths-school-continue"
              >Continue</LargeButton
            >
          </div>
        </form>

        <form v-else @submit.prevent="submit" autocomplete="off">
          <template
            v-for="question in NTHS_APPLICATION_QUESTIONS"
            :key="question.key"
          >
            <p v-if="question.key === NTHS_COMMITMENTS[0].key" class="eyebrow">
              What you're signing up for
            </p>
            <FormTextArea
              v-if="question.type === 'longText'"
              v-model="responses[question.key] as string"
              :name="question.key"
              :testid="questionTestId(question)"
              :label="question.label"
              :placeholder="question.placeholder"
              :isRequired="question.isRequired !== false"
              :rows="4"
              :maxLength="2000"
              :blurEvent="EVENTS.NTHS_APPLICATION_QUESTION_ANSWERED"
              :blurEventProperties="questionAnsweredProperties(question)"
            />
            <FormInput
              v-else-if="question.type === 'shortText'"
              v-model="responses[question.key] as string"
              :name="question.key"
              :label="question.label"
              :placeholder="question.placeholder"
              :isRequired="question.isRequired !== false"
              :blurEvent="EVENTS.NTHS_APPLICATION_QUESTION_ANSWERED"
              :blurEventProperties="questionAnsweredProperties(question)"
            />
            <FormCheckBox
              v-else
              v-model="responses[question.key] as boolean"
              :name="question.key"
              :label="question.label"
              :isRequired="question.isRequired !== false"
            />
          </template>

          <div class="footer">
            <LargeButton
              data-testid="nths-cancel"
              :showArrow="false"
              :disabled="isSubmitting"
              @click="cancel"
              >Cancel</LargeButton
            >
            <LargeButton
              data-testid="nths-back"
              :showArrow="false"
              :disabled="isSubmitting"
              @click="goBackToSchool"
              >Back</LargeButton
            >
            <LargeButton
              variant="primary-blue"
              type="submit"
              :showArrow="false"
              :disabled="isQuestionsStepIncomplete || isSubmitting"
              >Submit application</LargeButton
            >
          </div>
        </form>
      </template>
      <loader v-if="isSubmitting" overlay />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.page {
  display: flex;
  width: 100%;
  justify-content: center;
  padding: 32px 16px;
}

.container {
  position: relative;
  width: 100%;
  max-width: 640px;
  background-color: #fff;
  border-radius: 8px;
  padding: 32px;
  box-shadow:
    3px 3px 3px $c-shadow-header,
    -3px 3px 3px $c-shadow-header;
}

.sticker {
  position: absolute;
  top: 12px;
  right: -80px;
  width: 130px;
  height: 136px;
  pointer-events: none;

  @include breakpoint-below('huge') {
    top: -28px;
    right: -8px;
    width: 72px;
    height: 76px;
  }

  @include breakpoint-below('small') {
    display: none;
  }
}

.heading {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
}

.eyebrow {
  @include nths-quiet-eyebrow;
}

.title {
  font-weight: 500;
  margin: 0;
  @include breakpoint-below('medium') {
    font-size: 24px;
  }
}

.subtitle {
  color: $c-secondary-grey;
  margin: 0;
}

.help {
  margin-bottom: 16px;
}

form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.footer {
  border-top: rgb(224, 224, 224) 1px solid;
  padding-top: 1em;
  margin-top: 1em;
  display: flex;
  justify-content: end;
  align-items: center;
  gap: 12px;

  @include breakpoint-below('small') {
    flex-direction: column-reverse;
    align-items: stretch;
  }
}
</style>
