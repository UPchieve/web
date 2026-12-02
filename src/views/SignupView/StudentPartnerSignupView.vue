<template>
  <form-page-template>
    <div v-if="!showParentGuardianConfirmationPage" class="uc-form">
      <FormErrors :errors="errors" />

      <h1 v-if="studentPartner.name" class="uc-form-header">
        Welcome
        {{
          isCollegeBoardSearch
            ? ''
            : useParentGuardianSignUpFlow
              ? `Parent/Guardian!`
              : `Student!`
        }}
      </h1>
      <h1 v-else class="uc-form-header">Welcome to UPchieve!</h1>
      <p v-if="isCollegeBoardSearch" class="uc-form-text">
        UPchieve is here to connect you to 100% FREE, online tutoring and
        college counseling available 24/7! Start chatting with a tutor in less
        than 5 minutes
      </p>
      <p v-else-if="studentPartner.name" class="uc-form-text">
        Not with {{ studentPartner.name }}?
        <router-link class="uc-link" to="/sign-up">Click here</router-link>
      </p>
      <p v-else class="uc-form-text">
        We're a free online tutoring platform for high school students.
      </p>

      <div v-if="isSsoSignup">
        <div class="uc-form-element">
          <FormSelect
            name="grade"
            :label="`What is your ${getFormLabelIdentifierPossessive} current grade?`"
            v-model="formData.gradeLevel"
            placeholder="Select your grade"
            aria-label="Select your grade"
            :options="gradeLevels"
            :is-required="true"
          />
        </div>

        <LineDivider text="Sign up with" />
        <div class="sso-container">
          <SsoButton
            v-if="useGoogleSSO"
            @click="signUpWithSso(SsoProvider.GOOGLE)"
            class="sso-button"
            buttonText="Google"
            :ssoMethod="SsoProvider.GOOGLE"
          />
          <SsoButton
            v-if="useCleverSSO"
            @click="signUpWithSso(SsoProvider.CLEVER)"
            class="sso-button"
            buttonText="Clever"
            :ssoMethod="SsoProvider.CLEVER"
          />
          <SsoButton
            v-if="useClassLinkSSO"
            @click="signUpWithSso(SsoProvider.CLASSLINK)"
            class="sso-button"
            buttonText="ClassLink"
            :ssoMethod="SsoProvider.CLASSLINK"
          />
        </div>
        <p class="terms-text">
          By clicking the button above, you agree to our
          <a href="https://upchieve.org/legal" target="_blank" class="uc-link"
            >User Agreement</a
          >.
        </p>
      </div>

      <form
        v-else
        autocomplete="off"
        data-testid="partner-signup-form"
        @submit.prevent="registerPartnerStudent"
      >
        <div v-if="requirePartnerSite" class="uc-form-element">
          <label
            for="site"
            v-bind:class="{
              error: hasFormValidationError(v$.formData.partnerSite),
            }"
          >
            What is
            {{ getFormLabelIdentifierPossessive }}
            site?
          </label>
          <v-select-legacy
            id="site"
            data-testid="site-select"
            class="uc-form-select-input"
            v-model="formData.partnerSite"
            :placeholder="`Search for ${getFormLabelIdentifierPossessive} site`"
            v-bind:class="{
              'uc-form-select-input-invalid': hasFormValidationError(
                v$.formData.partnerSite
              ),
            }"
            :options="getSortedPartnerSites"
            searchable="true"
            :clearable="false"
            @close="() => v$.formData.partnerSite.$touch()"
            required
          ></v-select-legacy>
        </div>

        <FormInput
          name="firstName"
          :label="`What is ${getFormLabelIdentifierPossessive} first name?`"
          :placeholder="`Enter ${getFormLabelIdentifierPossessive} first name`"
          v-model="formData.firstName"
          :validation="v$.formData.firstName"
        />

        <FormInput
          name="lastName"
          :label="`What is ${getFormLabelIdentifierPossessive} last name?`"
          :placeholder="`Enter ${getFormLabelIdentifierPossessive} last name`"
          v-model="formData.lastName"
          :validation="v$.formData.lastName"
        />

        <FormCheckBox
          v-if="showHighSchoolCheckbox"
          name="highSchoolCheckbox"
          v-model="isHighSchoolStudent"
          :label="`${getFormQuestionIdentifier} currently a middle or high school student?`"
          :is-required="false"
        />

        <div class="uc-form-element">
          <FormSelect
            name="grade"
            :label="`What is ${getFormLabelIdentifierPossessive} current grade?`"
            v-model="formData.gradeLevel"
            placeholder="Select your grade"
            aria-label="Select your grade"
            :options="gradeLevels"
            :is-required="true"
          />
        </div>

        <div v-if="showHighSchoolSelector" class="uc-form-element">
          <label
            for="school"
            v-bind:class="{
              error: hasFormValidationError(v$.formData.schoolId),
            }"
            >What is
            {{ getFormLabelIdentifierPossessive }}
            school?</label
          >
          <autocomplete
            id="school"
            base-class="uc-form-autocomplete-input"
            :search="autocompleteSchool"
            :placeholder="`Search for ${getFormLabelIdentifierPossessive} school`"
            :aria-label="`Search for ${getFormLabelIdentifierPossessive} school`"
            :get-result-value="getSchoolDisplayName"
            :debounce-time="500"
            @submit="handleSelectHighSchool"
            @blur="v$.formData.schoolId.$touch()"
            v-bind:class="{
              'uc-form-autocomplete-input-invalid': hasFormValidationError(
                v$.formData.schoolId
              ),
            }"
          >
            <template #result="{ result, props }">
              <li v-bind="props">
                <div v-if="result.name" class="result">
                  {{ result.name }} ({{ result.city }}, {{ result.state }})
                </div>
                <a
                  v-if="result.cantFindSchool"
                  target="_blank"
                  href="https://upchieve.org/cant-find-school"
                >
                  <div class="result">
                    {{ CANNOT_FIND_SCHOOL_TEXT }}
                  </div>
                </a>
              </li>
            </template>
          </autocomplete>
        </div>

        <FormCheckBox
          v-if="showCollegeCheckbox"
          name="collegeCheckbox"
          v-model="isCollegeStudent"
          :label="`${getFormQuestionIdentifier} currently a college student?`"
          :is-required="false"
        />

        <FormInput
          v-if="showCollegeInput"
          name="college"
          :label="`What is ${getFormLabelIdentifierPossessive} college?`"
          :placeholder="`Enter ${getFormLabelIdentifierPossessive} college`"
          v-model="formData.college"
          :validation="v$.formData.college"
        />

        <FormEmail
          v-model="formData.email"
          :label="`What is ${getFormLabelIdentifierPossessive} email?`"
          :placeholder="`Enter ${getFormLabelIdentifierPossessive} email address`"
          @blur="v$.formData.email.$touch"
        />

        <FormEmail
          v-if="useParentGuardianSignUpFlow"
          v-model="formData.parentGuardianEmail"
          name="parent-email"
          label="What is your email?"
          placeholder="Enter your email address"
          @blur="v$.formData.parentGuardianEmail.$touch"
        />

        <FormPassword
          v-if="!useParentGuardianSignUpFlow"
          v-model="formData.password"
          label="Create a password"
          placeholder="Create a password"
          show-password-requirements
          @blur="v$.formData.password.$touch"
        />

        <div class="uc-form-element" v-if="requireSignupSource">
          <FormSelect
            name="signup-source"
            label="How did you hear about us?"
            v-model="formData.signupSourceId"
            placeholder="Select how you heard about us"
            :options="isLoadingSignupSource ? [] : signupSourcesOptions"
            option-text-field="name"
            :is-required="true"
            :reduce="reduceSignupSource"
          />
        </div>
        <FormInput
          v-if="shouldShowOtherSignupInput()"
          name="other-signup-source"
          label="How did you hear about us?"
          v-model="formData.otherSignupSource"
          autofocus
        />

        <button
          class="uc-form-button"
          type="submit"
          :disabled="isSignUpButtonDisabled()"
        >
          Sign Up
        </button>
        <p class="terms-text">
          By clicking the button above, you agree to our
          <a href="https://upchieve.org/legal" target="_blank" class="uc-link"
            >User Agreement</a
          >.
        </p>
      </form>
    </div>
    <div v-if="showParentGuardianConfirmationPage" class="uc-form">
      <div class="uc-column justify-center items-center h-full center">
        <verification-badge />
        <h1>You're all set!</h1>
        <p>
          An account for
          <span data-e2e-ignore>{{ formData.firstName }}</span> has been
          created.
        </p>
        <p>
          We have sent an email to
          <span id="ph-no-capture">{{ formData.email }}</span> to set a
          password.
        </p>
      </div>
    </div>
  </form-page-template>
</template>

<script lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router'
import LoggerService from '@/services/LoggerService'
import NetworkService, { isNetworkError } from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import type { StudentPartnerOrgManuallyApprovedResponse } from '@upchieve/api-contracts/auth'

type ExposedPartner = {
  studentPartner: StudentPartnerOrgManuallyApprovedResponse['studentPartner']
}

export default {
  beforeRouteEnter(
    to: RouteLocationNormalized,
    _from: RouteLocationNormalized,
    next: NavigationGuardNext
  ) {
    const partnerKey = String(to.params.partnerKey)

    NetworkService.getStudentPartner(partnerKey)
      .then((res) => {
        const studentPartner = res.studentPartner
        if (!studentPartner) return next('/sign-up')
        if (studentPartner.deactivated) {
          AnalyticsService.captureEvent(
            EVENTS.STUDENT_VISITED_DEACTIVATED_PARTNER,
            { partner: partnerKey }
          )
          return next('/sign-up')
        }
        return next((vm: ComponentPublicInstance) => {
          ;(vm as ComponentPublicInstance & ExposedPartner).studentPartner =
            studentPartner
        })
      })
      .catch((err) => {
        if (!isNetworkError(err) || err.status !== 404) {
          // we shouldn't get 422 here, since semantics of GET request are expected
          // to be correct regardless of user input
          LoggerService.noticeError(err)
        }
        return next('/sign-up')
      })
  },
}
</script>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { useVuelidate } from '@vuelidate/core'
import {
  email as emailValidator,
  helpers,
  required,
  requiredIf,
} from '@vuelidate/validators'
import { backOff } from 'exponential-backoff'
import Autocomplete from '@trevoreyre/autocomplete-vue'

import FormPageTemplate from '@/components/FormPageTemplate.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import FormEmail from '@/components/FormEmail.vue'
import FormErrors from '@/components/FormErrors.vue'
import FormInput from '@/components/FormInput.vue'
import FormPassword from '@/components/FormPassword.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import SsoButton from '@/components/SsoButton.vue'
import LineDivider from '@/components/LineDivider.vue'
import VerificationBadge from '@/assets/verification.svg'
import AuthService from '@/services/AuthService'
import { SsoProvider } from '@/services/SsoService'
import { GRADES, INELIGIBLE_LOCAL_STORAGE_KEY } from '@/consts'
import config from '@/config'
import * as signupUtils from '@/utils/signup-utils'
import type {
  SchoolPublic,
  StudentSignupSourcesPublic,
} from '@upchieve/api-contracts/eligibility'

type SchoolResult = SchoolPublic | { cantFindSchool: true }

const route = useRoute()
const router = useRouter()

const PASSWORD_PATTERN = /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.{8,})/
const CANNOT_FIND_SCHOOL_TEXT = `Can't find your school?`
const gradeLevels = GRADES

const useGoogleSSO = ref(false)
const useCleverSSO = ref(false)
const useClassLinkSSO = ref(false)
const useParentGuardianSignUpFlow = ref(false)
const showParentGuardianConfirmationPage = ref(false)
const studentPartner = ref<
  Partial<StudentPartnerOrgManuallyApprovedResponse['studentPartner']>
>({
  name: '',
  highSchoolSignup: false,
  collegeSignup: false,
  schoolSignupRequired: false,
  sites: [],
})
const isHighSchoolStudent = ref(false)
const isCollegeStudent = ref(false)
const formData = reactive<{
  college: string
  email: string
  firstName: string
  lastName: string
  otherSignupSource: string
  partnerSite: string | undefined
  password: string
  parentGuardianEmail: string
  schoolId: string | undefined
  signupSourceId: string | number | undefined
  gradeLevel: string
}>({
  college: '',
  email: '',
  firstName: '',
  lastName: '',
  otherSignupSource: '',
  partnerSite: undefined,
  password: '',
  parentGuardianEmail: '',
  schoolId: undefined,
  signupSourceId: undefined,
  gradeLevel: '',
})
const errors = ref<string[]>([])
const signupSourcesOptions = ref<StudentSignupSourcesPublic[] | undefined>([])
const isLoadingSignupSource = ref(false)
const isSubmittingForm = ref(false)

// extracting the first word out of the gradeLevels
// example: "8th grade" --> "8th"
const trimGradeLevel = computed(() => formData.gradeLevel.split(' ')[0])

const isSsoSignup = computed(
  () =>
    (useGoogleSSO.value || useCleverSSO.value || useClassLinkSSO.value) &&
    !useParentGuardianSignUpFlow.value
)

const onlyHighSchoolRequired = computed(
  () =>
    studentPartner.value.highSchoolSignup &&
    !studentPartner.value.collegeSignup &&
    studentPartner.value.schoolSignupRequired
)

const onlyCollegeRequired = computed(
  () =>
    studentPartner.value.collegeSignup &&
    !studentPartner.value.highSchoolSignup &&
    studentPartner.value.schoolSignupRequired
)

const showHighSchoolCheckbox = computed(() => {
  // Don't show if high school input is disabled
  if (!studentPartner.value.highSchoolSignup) return false

  // Don't show if high school input is required
  if (onlyHighSchoolRequired.value) return false

  // Only show if high school input is enabled but not required, i.e. optional
  return true
})

const showHighSchoolSelector = computed(() => {
  // No high school input
  if (!studentPartner.value.highSchoolSignup) return false

  // Require high school input
  if (onlyHighSchoolRequired.value) return true

  // Optional high school input, so show if the checkbox is selected
  return isHighSchoolStudent.value
})

const showCollegeCheckbox = computed(() => {
  // Don't show if high school input is disabled
  if (!studentPartner.value.collegeSignup) return false

  // Don't show if high school input is required
  if (onlyCollegeRequired.value) return false

  // Only show if high school input is enabled but not required, i.e. optional
  return true
})

const showCollegeInput = computed(() => {
  // Don't show if college input is disabled
  if (!studentPartner.value.collegeSignup) return false

  // Show if college input is required
  if (onlyCollegeRequired.value) return true

  // Only show if high school input is enabled but not required, i.e. optional
  return isCollegeStudent.value
})

const requirePartnerSite = computed(() => !!studentPartner.value.sites)
const requireSignupSource = computed(
  () => studentPartner.value.isManuallyApproved
)

const getFormQuestionIdentifier = computed(() =>
  signupUtils.getFormQuestionIdentifier(useParentGuardianSignUpFlow.value)
)
const getFormLabelIdentifierPossessive = computed(() =>
  signupUtils.getFormLabelIdentifierPossessive(
    useParentGuardianSignUpFlow.value
  )
)

const getSortedPartnerSites = computed(() =>
  Array.from(studentPartner.value.sites ?? []).sort()
)
const isCollegeBoardSearch = computed(
  () => route.params.partnerKey === 'college-board-search'
)

function shouldShowOtherSignupInput() {
  if (isLoadingSignupSource.value || !signupSourcesOptions.value) {
    return false
  }
  const otherOption = signupSourcesOptions.value.find((s) => s.name === 'Other')
  return !!otherOption && otherOption.id === formData.signupSourceId
}

const rules = {
  formData: {
    partnerSite: {
      required: helpers.withMessage(
        'Required',
        requiredIf(() => requirePartnerSite.value)
      ),
    },
    firstName: { required: helpers.withMessage('Required', required) },
    lastName: { required: helpers.withMessage('Required', required) },
    schoolId: {
      required: helpers.withMessage(
        'Required',
        requiredIf(() => showHighSchoolSelector.value)
      ),
    },
    college: {
      required: helpers.withMessage(
        'Required',
        requiredIf(() => showCollegeInput.value)
      ),
    },
    email: {
      isValidEmail: helpers.withMessage(
        'Not a valid email address',
        emailValidator
      ),
      required: helpers.withMessage('Required', required),
    },
    password: {
      isPasswordValid: helpers.regex(PASSWORD_PATTERN),
      required: helpers.withMessage(
        'Required',
        requiredIf(() => !useParentGuardianSignUpFlow.value)
      ),
    },
    parentGuardianEmail: {
      isValidEmail: helpers.withMessage(
        'Not a valid email address',
        emailValidator
      ),
      required: helpers.withMessage(
        'Required',
        requiredIf(() => useParentGuardianSignUpFlow.value)
      ),
    },
    signupSourceId: {
      required: helpers.withMessage(
        'Required',
        requiredIf(() => !!requireSignupSource.value)
      ),
    },
    otherSignupSource: {
      required: helpers.withMessage(
        'Required',
        requiredIf(() => shouldShowOtherSignupInput())
      ),
    },
    gradeLevel: {
      required: helpers.withMessage('Required', required),
    },
  },
}
const v$ = useVuelidate(rules, { formData })

function isFailureRedirect(params: LocationQuery) {
  return Object.keys(params).includes('error')
}

function isProvider(params: LocationQuery, provider: SsoProvider) {
  return params['sso'] === provider || params['provider'] === provider
}

function shouldUseParentGuardianSignUpFlow(params: LocationQuery) {
  for (const key in params) {
    if (key.trim() === 'parent') {
      return true
    }
  }
  return false
}

function autocompleteSchool(input: string) {
  formData.schoolId = undefined

  return new Promise<SchoolResult[]>((resolve) => {
    if (input.length < 3) {
      return resolve([])
    }

    const cantFindSchoolItem: SchoolResult = {
      cantFindSchool: true,
    }

    NetworkService.searchSchool({ query: input })
      .then((response) => response.results)
      .then((schools) => {
        resolve([...schools, cantFindSchoolItem])
      })
  })
}

function getSchoolDisplayName(school: SchoolResult) {
  if ('cantFindSchool' in school) {
    return CANNOT_FIND_SCHOOL_TEXT
  }
  return `${school.name} (${school.city}, ${school.state})`
}

function handleSelectHighSchool(school: SchoolResult) {
  formData.schoolId = 'upchieveId' in school ? school.upchieveId : undefined
}

function reduceSignupSource(option: StudentSignupSourcesPublic) {
  return option.id
}

function hasFormErrors() {
  errors.value = []

  // If school sign up is required and both student and college options are true the student must select one
  if (
    studentPartner.value.schoolSignupRequired &&
    studentPartner.value.highSchoolSignup &&
    studentPartner.value.collegeSignup &&
    !isHighSchoolStudent.value &&
    !isCollegeStudent.value
  )
    errors.value.push(
      "You must select if you're a high school or college student."
    )

  if (isHighSchoolStudent.value && !formData.schoolId) {
    errors.value.push('You must select your high school.')
  }

  if (isCollegeStudent.value && !formData.college) {
    errors.value.push('You must enter a college.')
  }

  if (studentPartner.value.isManuallyApproved && !formData.signupSourceId) {
    errors.value.push('Please select an option for how you heard about us.')
  }

  return !!errors.value.length
}

async function getSignupSources() {
  isLoadingSignupSource.value = true
  try {
    const res = await backOff(() => NetworkService.getStudentSignupSources())
    signupSourcesOptions.value = res.signupSources
  } catch (err) {
    LoggerService.noticeError(err)
  } finally {
    isLoadingSignupSource.value = false
  }
}

function registerPartnerStudent() {
  isSubmittingForm.value = true

  if (hasFormErrors()) {
    return
  }

  AuthService.registerStudent({
    college: formData.college,
    email: formData.email,
    firstName: formData.firstName,
    lastName: formData.lastName,
    otherSignupSource: formData.otherSignupSource,
    parentGuardianEmail: formData.parentGuardianEmail,
    password: formData.password,
    schoolId: formData.schoolId,
    signupSourceId: formData.signupSourceId,
    studentPartnerOrgKey: String(route.params.partnerKey),
    studentPartnerOrgSiteName: formData.partnerSite,
    gradeLevel: trimGradeLevel.value,
  })
    .then(() => {
      if (useParentGuardianSignUpFlow.value) {
        showParentGuardianConfirmationPage.value = true
      } else {
        router.push('/verify')
      }
    })
    .catch((err: unknown) => {
      isSubmittingForm.value = false
      errors.value.push(
        (isNetworkError(err) ? err.serverMessage : undefined) ??
          'Failed: Please try again.'
      )
      if (!(isNetworkError(err) && err.status === 422)) {
        LoggerService.noticeError(err)
      }
    })
}

function captureSsoClickEvent(provider: SsoProvider) {
  if (provider === SsoProvider.GOOGLE) {
    AnalyticsService.captureEvent(
      EVENTS.PARTNER_STUDENT_CLICKED_SIGN_UP_WITH_GOOGLE
    )
  }
  if (provider === SsoProvider.CLEVER) {
    AnalyticsService.captureEvent(
      EVENTS.PARTNER_STUDENT_CLICKED_SIGN_UP_WITH_CLEVER
    )
  }
  if (provider === SsoProvider.CLASSLINK) {
    AnalyticsService.captureEvent(
      EVENTS.PARTNER_STUDENT_CLICKED_SIGN_UP_WITH_CLASSLINK
    )
  }
}

function signUpWithSso(provider: SsoProvider) {
  captureSsoClickEvent(provider)

  // TODO: Early exit if grade isn't selected and add disabled to SSOButton until grade is selected?
  localStorage.setItem('isSSOSignUpRedirect', 'true')
  const data = {
    errorRedirect: route.path,
    gradeLevel: trimGradeLevel.value,
    isLogin: 'false',
    provider,
    studentPartnerOrgKey: String(studentPartner.value.key),
  }
  const params = new URLSearchParams(data).toString()
  const url = `${config.serverRoot}/auth/sso?${params}`
  window.location.replace(url)
}

function hasFormValidationError(el: { $errors: unknown[] }) {
  return !!el.$errors.length
}

function isSignUpButtonDisabled() {
  return (
    v$.value.formData.$errors.length > 0 ||
    v$.value.formData.$silentErrors.length > 0 ||
    isSubmittingForm.value
  )
}

onMounted(() => {
  localStorage.removeItem('isSSOSignUpRedirect')
  localStorage.removeItem(INELIGIBLE_LOCAL_STORAGE_KEY)
  const params = route.query
  if (isProvider(params, SsoProvider.GOOGLE)) {
    useGoogleSSO.value = true
  }
  if (isProvider(params, SsoProvider.CLEVER)) {
    useCleverSSO.value = true
  }
  if (isProvider(params, SsoProvider.CLASSLINK)) {
    useClassLinkSSO.value = true
  }
  if (shouldUseParentGuardianSignUpFlow(params)) {
    useParentGuardianSignUpFlow.value = true
  }
  if (isFailureRedirect(params)) {
    errors.value.push(
      String(params['error'] || 'Failed to sign up with Google.')
    )
  }
})

getSignupSources()

defineExpose({ studentPartner })
</script>

<style lang="scss" scoped>
.uc-form-text {
  margin-top: 10px;
}

.uc-form-checkbox {
  margin-top: 10px;
}

.break-line {
  background-color: $c-secondary-grey;
  height: 1px;
}

.or-text {
  color: $c-secondary-grey;
  font-style: italic;
  padding: 0 10px;
  margin: 0;
}

.terms-text {
  font-size: 14px;
  font-style: italic;
  margin: 4px 0;
  text-align: center;
}
</style>
