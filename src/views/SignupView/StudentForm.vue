<template>
  <div v-if="step === 'eligibility' || step === 'referred'">
    <FormErrors :errors="errors" />

    <h1
      v-if="!isCollegeConfidential"
      class="uc-form-header"
      data-testid="eligibility-title"
    >
      {{ customEligibilityHeader || `Awesome! Let's check if we're a match` }}
    </h1>
    <div
      v-if="
        partnerKey === 'bigfuture' &&
        !showBigFutureUpdatedEligibilityIntroCopy &&
        eligibilitySubStep !== 'secondary'
      "
    >
      <p class="uc-form-text">{{ bigFutureIntroCopy }}</p>
    </div>
    <div v-if="eligibilitySubStep === 'secondary'">
      <p class="uc-form-text">
        You weren't eligible based on your school 😢, but lots of kids qualify
        based on their zip code—let's see if we can give you access to 1:1
        college counseling!
      </p>
    </div>
    <div v-if="showBigFutureUpdatedEligibilityIntroCopy">
      <p class="uc-form-text">Just one more step to access free tutoring!</p>
    </div>
    <div v-if="isCollegeConfidential" data-testid="college-confidential-pitch">
      <h1 class="uc-form-header">Get that A you deserve!</h1>
      <p class="uc-form-text">
        Students who use UPchieve get better grades in their classes and are
        more competitive during college admission season! Sign up for free
        access to the 24/7 academic support that can help you achieve your
        dream.
      </p>
    </div>
    <div v-if="isCodeDotOrgStudent" data-testid="code-dot-org-custom-copy">
      Create an account now to access FREE, 24/7 tutoring in all your classes,
      including AP Computer Science.
    </div>

    <form
      v-if="showBigFutureEmailFirstFlow"
      data-testid="big-future-email-form"
      autocomplete="off"
      class="uc-column"
      @submit.prevent="submitBigFutureEmail()"
    >
      <FormEmail
        v-model="eligibility.studentEmail"
        data-testid="student-email-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} email address`"
        :aria-label="`Enter ${getFormLabelIdentifierPossessive} email address`"
        label="Email"
        v-bind:class="{
          'uc-form-text-input-invalid': hasFormValidationError(
            v$.eligibility.studentEmail
          ),
        }"
        @blur="v$.eligibility.studentEmail.$touch"
        is-autofocused
      />

      <button
        data-testid="eligibility-form-submit-btn"
        class="uc-form-button"
        :disabled="cannotSubmitForm(v$.eligibility.studentEmail)"
        type="submit"
      >
        Continue
      </button>
    </form>

    <form
      v-else-if="eligibilitySubStep === 'primary'"
      data-testid="eligibility-form"
      autocomplete="off"
      class="uc-column"
      @submit.prevent="
        isReferred ? submitReferralEligibilityForm() : submitEligibilityForm()
      "
    >
      <div class="uc-form-element">
        <FormSelect
          id="grade"
          name="grade"
          label="Grade"
          :options="gradeLevels"
          :placeholder="`Select ${getFormLabelIdentifierPossessive} grade`"
          v-model="eligibility.currentGrade"
          data-testid="student-grade-select"
          :is-required="true"
        />
      </div>

      <div class="uc-form-element">
        <div class="uc-row justify-between">
          <label
            for="school-bf"
            v-bind:class="{
              error: hasFormValidationError(v$.eligibility.highSchool),
            }"
            >School</label
          >
          <div
            v-if="hasFormValidationError(v$.eligibility.highSchool)"
            class="error-caption"
          >
            {{ getFormValidationError(v$.eligibility.highSchool) }}
          </div>
        </div>
        <autocomplete
          id="school-bf"
          data-testid="student-school-autocomplete"
          base-class="uc-form-autocomplete-input"
          :placeholder="`Search for ${getFormLabelIdentifierPossessive} school`"
          :aria-label="`Search for ${getFormLabelIdentifierPossessive} school`"
          :search="autocompleteSchool"
          :get-result-value="getSchoolDisplayName"
          :debounce-time="500"
          @submit="handleSelectHighSchool"
          @blur="v$.eligibility.highSchool.$touch"
          v-bind:class="{
            'uc-form-autocomplete-input-invalid': hasFormValidationError(
              v$.eligibility.highSchool
            ),
          }"
          required
        >
          <template #result="{ result, props }">
            <li v-bind="props" data-testid="school-result">
              <div v-if="result.name" id="ph-no-capture" class="result">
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

      <button
        data-testid="eligibility-form-submit-btn"
        class="uc-form-button"
        :disabled="
          cannotSubmitForm(v$.eligibility.highSchool) ||
          cannotSubmitForm(v$.eligibility.currentGrade)
        "
        type="submit"
      >
        Continue
      </button>
    </form>

    <form
      v-else-if="eligibilitySubStep === 'secondary'"
      data-testid="eligibility-form"
      autocomplete="off"
      class="uc-column"
      @submit.prevent="
        isReferred ? submitReferralEligibilityForm() : submitEligibilityForm()
      "
    >
      <FormInput
        name="zipCode"
        label="Zip Code"
        testid="student-zipcode-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} zip code`"
        v-model="eligibility.zipCode"
        :validation="v$.eligibility.zipCode"
      />

      <button
        data-testid="eligibility-form-submit-btn"
        class="uc-form-button"
        :disabled="cannotSubmitForm(v$.eligibility)"
        type="submit"
      >
        Continue
      </button>
    </form>

    <form
      v-else
      id="form-eligibility"
      data-testid="eligibility-form"
      autocomplete="off"
      class="uc-column"
      @submit.prevent="
        isReferred ? submitReferralEligibilityForm() : submitEligibilityForm()
      "
    >
      <FormInput
        v-if="useParentGuardianSignUpFlow"
        name="studentFirstName"
        :label="`What is ${getFormLabelIdentifierPossessive} first name?`"
        testid="pg-student-first-name-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} first name`"
        v-model="eligibility.studentFirstName"
        :validation="v$.eligibility.studentFirstName"
      />

      <FormInput
        v-if="useParentGuardianSignUpFlow"
        name="studentLastName"
        :label="`What is ${getFormLabelIdentifierPossessive} last name?`"
        testid="pg-student-last-name-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} last name`"
        v-model="eligibility.studentLastName"
        :validation="v$.eligibility.studentLastName"
      />

      <div class="uc-form-element">
        <FormSelect
          id="grade"
          name="grade"
          label="Grade"
          :options="gradeLevels"
          :placeholder="`Select ${getFormLabelIdentifierPossessive} grade`"
          v-model="eligibility.currentGrade"
          :is-required="true"
          data-testid="student-grade-select"
        />
      </div>

      <div class="uc-form-element">
        <div class="uc-row justify-between">
          <label
            for="school"
            v-bind:class="{
              error: hasFormValidationError(v$.eligibility.highSchool),
            }"
            >School</label
          >
          <div
            v-if="hasFormValidationError(v$.eligibility.highSchool)"
            class="error-caption"
          >
            {{ getFormValidationError(v$.eligibility.highSchool) }}
          </div>
        </div>
        <autocomplete
          id="school"
          data-testid="student-school-autocomplete"
          base-class="uc-form-autocomplete-input"
          :placeholder="`Search for ${getFormLabelIdentifierPossessive} school`"
          :aria-label="`Search for ${getFormLabelIdentifierPossessive} school`"
          :search="autocompleteSchool"
          :get-result-value="getSchoolDisplayName"
          :debounce-time="500"
          @submit="handleSelectHighSchool"
          @blur="v$.eligibility.highSchool.$touch"
          v-bind:class="{
            'uc-form-autocomplete-input-invalid': hasFormValidationError(
              v$.eligibility.highSchool
            ),
          }"
          required
        >
          <template #result="{ result, props }">
            <li v-bind="props" data-testid="school-result">
              <div v-if="result.name" id="ph-no-capture" class="result">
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

      <FormInput
        name="zipCode"
        label="Zip Code"
        testid="student-zipcode-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} zip code`"
        v-model="eligibility.zipCode"
        :validation="v$.eligibility.zipCode"
      />

      <div v-if="!skipEligibilityEmail && !isEmailEligibilityHidden">
        <FormEmail
          v-model="eligibility.studentEmail"
          name="student-email"
          testid="student-email-input"
          :placeholder="`Enter ${getFormLabelIdentifierPossessive} email address`"
          :aria-label="`Enter ${getFormLabelIdentifierPossessive} email address`"
          :metadata="`We will only use this email to notify ${getFormLabelIdentifier} if ${getFormLabelIdentifierPossessive} eligibility status changes in the future.`"
          @blur="v$.eligibility.studentEmail.$touch"
        />

        <FormEmail
          v-if="useParentGuardianSignUpFlow"
          v-model="eligibility.parentGuardianEmail"
          name="parent-guardian-email"
          testid="parent-guardian-email-input"
          label="Your Email"
          placeholder="Enter your email address"
          aria-label="Enter your email address"
          @blur="v$.eligibility.parentGuardianEmail.$touch"
        />
      </div>

      <button
        id="btn-eligibility-submit"
        data-testid="eligibility-form-submit-btn"
        class="uc-form-button"
        :disabled="cannotSubmitForm(v$.eligibility)"
        type="submit"
      >
        Continue
      </button>
    </form>
    <p class="uc-form-text below text-center">
      Already have an account?
      <router-link class="uc-link" to="/login">Log In</router-link>
    </p>
  </div>

  <div
    v-else-if="step === 'eligible'"
    class="uc-column justify-center items-center h-full"
  >
    <verification-badge />
    <h1 class="uc-form-header center">Woohoo, you're eligible!</h1>
    <p class="uc-form-text center">Finish setting up your free account</p>
    <button
      class="uc-form-button"
      data-testid="eligible-continue-btn"
      @click="accountPage"
      type="button"
    >
      Continue
    </button>
  </div>

  <div
    v-else-if="step === 'ineligible'"
    class="uc-column justify-center items-center h-full"
  >
    <error-badge />
    <h1 class="uc-form-header center" data-testid="ineligible-title">
      {{ title }}
    </h1>

    <p v-if="isCollegeStudent" class="small-paragraph">
      We don't have the capacity to help college students right now, but did you
      know that many UPchieve students dream of going to college just like you?
      Give back by
      <a href="https://upchieve.org/volunteer" target="_blank" class="uc-link"
        >becoming an Academic Coach.</a
      >
    </p>
    <p v-else class="small-paragraph" data-testid="eligibility-appeal-message">
      We weren't able to verify
      {{ getFormLabelIdentifierPossessive }}
      eligibility based on the information you've entered so far.
      <strong
        >Don't worry: {{ getFormLabelIdentifier }} may still be
        eligible!</strong
      >
      {{ getIneligibleCanAppealText }}
    </p>

    <p v-if="isCollegeStudent" class="small-paragraph">
      <i
        >Still need help?
        <a
          href="https://upchieve.org/resources-for-college-students"
          target="_blank"
          class="uc-link"
        >
          Find college resources here.
        </a></i
      >
    </p>

    <button
      v-if="!isCollegeStudent"
      class="uc-form-button"
      data-testid="ineligible-continue-btn"
      type="button"
      @click="ineligibleContinue"
    >
      Continue
    </button>
  </div>

  <div
    id="pg-confirmation-message"
    v-else-if="step === 'parentGuardianConfirmation'"
    class="uc-form"
    data-testid="pg-confirmation-message"
  >
    <div class="uc-column justify-center items-center h-full center">
      <verification-badge />
      <h1>You're all set!</h1>
      <p>An account for {{ eligibility.studentFirstName }} has been created.</p>
      <p>
        We have sent an email to
        <span id="ph-no-capture" data-e2e-ignore>{{
          eligibility.studentEmail
        }}</span>
        to set a password.
      </p>
    </div>
  </div>

  <div v-else-if="step === 'account' && isCleverStudentRedirect">
    <FormErrors :errors="errors" />

    <h1 class="uc-form-header">Welcome Clever student!</h1>
    <p class="mt-2">Enter your student email to get started using UPchieve.</p>

    <FormEmail v-model="credentials.email" testid="clever-email-input" />

    <button
      class="uc-form-button"
      data-testid="clever-continue-btn"
      type="submit"
      :disabled="
        v$.credentials.email.$error ||
        v$.credentials.email.$silentErrors.length > 0 ||
        isSubmittingAccountForm
      "
      @click="() => submitAccountForm(true)"
    >
      Continue
    </button>
  </div>

  <div v-else-if="step === 'account'">
    <FormErrors :errors="errors" />

    <h1 class="uc-form-header">Finish creating your free account</h1>
    <p class="uc-form-text">
      Already have an account?
      <router-link class="uc-link" to="/login">Log In</router-link>
    </p>

    <div>
      <button
        class="uc-form-button google"
        data-testid="google-signup-btn"
        @click.prevent="signUpWithGoogle"
        :disabled="isSubmittingAccountForm"
        type="button"
      >
        <google-logo />
        Sign Up with Google
      </button>
      <p class="terms-text">
        By clicking the button above, you agree to our
        <a href="https://upchieve.org/legal" target="_blank" class="uc-link"
          >User Agreement</a
        >.
      </p>
      <div class="uc-row items-center w-full break-line-container">
        <span class="break-line w-full"></span>
        <p class="or-text">or</p>
        <span class="break-line w-full"></span>
      </div>
    </div>

    <form
      autocomplete="off"
      aria-label="Create student account"
      data-testid="account-form"
      @submit.prevent="submitAccountForm()"
    >
      <FormInput
        name="firstName"
        label="First Name"
        testid="student-first-name-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} first name`"
        v-model="profile.firstName"
        :validation="v$.profile.firstName"
      />

      <FormInput
        name="lastName"
        label="Last Name"
        testid="student-last-name-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} last name`"
        v-model="profile.lastName"
        :validation="v$.profile.lastName"
      />

      <FormEmail
        v-if="!eligibility.studentEmail"
        v-model="credentials.email"
        testid="account-email-input"
        :placeholder="`Enter ${getFormLabelIdentifierPossessive} email address`"
        :aria-label="`Enter ${getFormLabelIdentifierPossessive} email address`"
        @blur="v$.credentials.email.$touch"
      />

      <FormPassword
        v-model="credentials.password"
        testid="student-password-input"
        placeholder="Create a password"
        aria-label="Create a password"
        show-password-requirements
        @blur="v$.credentials.password.$touch"
      />

      <button
        class="uc-form-button"
        :disabled="
          isSubmittingAccountForm ||
          cannotSubmitForm(v$.profile) ||
          cannotSubmitForm(v$.credentials)
        "
        type="submit"
        data-testid="create-account-btn"
      >
        Create my account
      </button>
      <p class="terms-text">
        By clicking the button above, you agree to our
        <a href="https://upchieve.org/legal" target="_blank" class="uc-link"
          >User Agreement</a
        >.
      </p>
    </form>
  </div>

  <div v-else-if="step === 'international'" data-testid="international-step">
    <InternationalMessage />
  </div>
  <div v-else class="uc-form-body">Unexpected Error</div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  useRoute,
  useRouter,
  type LocationQuery,
  type LocationQueryValue,
} from 'vue-router'
import Autocomplete from '@trevoreyre/autocomplete-vue'
import LoggerService from '@/services/LoggerService'
import type { StudentPartnerOrgPublic } from '@/contracts/partner-orgs'
import { getSignUpPartner } from '@/services/SignUpService/StudentSignUpService'
import AnalyticsService from '@/services/AnalyticsService'
import VerificationBadge from '@/assets/verification.svg'
import ErrorBadge from '@/assets/error_badge.svg'
import GoogleLogo from '@/assets/google_logo.svg'
import { EVENTS, GRADES } from '@/consts'
import FormErrors from '@/components/FormErrors.vue'
import FormEmail from '@/components/FormEmail.vue'
import FormPassword from '@/components/FormPassword.vue'
import FormInput from '@/components/FormInput.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import InternationalMessage from './InternationalMessage.vue'
import { useStudentSignupForm } from '@/composables/useStudentSignupForm'
import { useSignupFormCopy } from '@/composables/useSignupFormCopy'
import { useStudentSchoolSearch } from '@/composables/useStudentSchoolSearch'
import { useBigFutureEmailFlow } from '@/composables/useBigFutureEmailFlow'
import { useCaptureOnFirstEntry } from '@/composables/useCaptureOnFirstEntry'
import { useStudentSignupSteps } from '@/composables/useStudentSignupSteps'
import { useStudentEligibilityCheck } from '@/composables/useStudentEligibilityCheck'
import { useStudentAccountSignup } from '@/composables/useStudentAccountSignup'
import {
  clearIsSSOSignUpRedirect,
  hasIneligibleStudentFlag,
} from '@/services/BrowserStorageService'

const route = useRoute()
const router = useRouter()

const gradeLevels = GRADES
const useParentGuardianSignUpFlow = ref(false)
const skipEligibilityEmail = ref(false)
const errors = ref<string[]>([])
const partnerKey = ref<LocationQueryValue | LocationQueryValue[]>()
const studentPartner = ref<StudentPartnerOrgPublic>()
const isCollegeConfidential = ref(false)
const isCleverStudentRedirect = ref(false)
const isReferred = ref(false)

const {
  eligibility,
  profile,
  credentials,
  v$,
  trimCurrentGrade,
  hasFormValidationError,
  cannotSubmitForm,
  getFormValidationError,
} = useStudentSignupForm({ skipEligibilityEmail, useParentGuardianSignUpFlow })
const steps = useStudentSignupSteps()
const {
  step,
  isDomesticIpAddress,
  internationalPage,
  accountPage,
  ineligibleContinue,
} = steps
useCaptureOnFirstEntry(
  EVENTS.STUDENT_ENTERED_EMAIL,
  () => eligibility.value.email,
  () => eligibility.value.studentEmail
)
useCaptureOnFirstEntry(
  EVENTS.STUDENT_ENTERED_ZIP_CODE,
  () => eligibility.value.zipCode
)
useCaptureOnFirstEntry(
  EVENTS.STUDENT_ENTERED_FIRST_NAME,
  () => profile.value.firstName
)
useCaptureOnFirstEntry(
  EVENTS.STUDENT_ENTERED_LAST_NAME,
  () => profile.value.lastName
)
useCaptureOnFirstEntry(
  EVENTS.STUDENT_ENTERED_PASSWORD,
  () => credentials.value.password
)
const {
  getIneligibleCanAppealText,
  getFormLabelIdentifierPossessive,
  getFormLabelIdentifier,
  getFormAddressee,
} = useSignupFormCopy(useParentGuardianSignUpFlow)
const {
  isSubmittingAccountForm,
  submitAccountForm,
  signUpWithGoogle,
  restoreFailedSsoSignUp,
} = useStudentAccountSignup({
  eligibility,
  credentials,
  profile,
  trimCurrentGrade,
  partnerKey,
  errors,
  step,
})
const {
  CANNOT_FIND_SCHOOL_TEXT,
  autocompleteSchool,
  getSchoolDisplayName,
  handleSelectHighSchool,
} = useStudentSchoolSearch(eligibility)
const {
  showBigFutureEmailFirstFlow,
  showBigFutureUpdatedEligibilityIntroCopy,
  isEmailEligibilityHidden,
  eligibilitySubStep,
  bigFutureIntroCopy,
  submitBigFutureEmail,
  applyBigFuturePartner,
} = useBigFutureEmailFlow({
  cannotSubmitForm,
  eligibility,
  errors,
  partnerKey,
  skipEligibilityEmail,
  v$,
})
const {
  isCollegeStudent,
  title,
  submitEligibilityForm,
  submitReferralEligibilityForm,
} = useStudentEligibilityCheck({
  eligibility,
  credentials,
  errors,
  partnerKey,
  skipEligibilityEmail,
  useParentGuardianSignUpFlow,
  trimCurrentGrade,
  eligibilitySubStep,
  steps,
})

const isCodeDotOrgStudent = computed(
  () => studentPartner.value?.key === 'code-org'
)
const customEligibilityHeader = computed(() => {
  if (studentPartner.value) {
    if (isCodeDotOrgStudent.value) {
      return 'Welcome to UPchieve!'
    }
    return `Welcome ${studentPartner.value.name} ${getFormAddressee.value}!`
  }
  return ''
})

function isFailureRedirect() {
  return !!route.query['provider']
}

function eligibilityPage(params: LocationQuery) {
  step.value = 'eligibility'
  const destination = {
    path: `/sign-up/student/eligibility`,
    query: params,
  }
  if (route.path !== destination.path && route.query !== destination.query) {
    router.replace(destination).catch((err) => {
      LoggerService.noticeError(err)
    })
  }
}

function shouldUseParentGuardianSignUpFlow(params: LocationQuery) {
  return Object.keys(params).some((key) => key.trim() === 'parent')
}

onMounted(async () => {
  const signUpPartner = getSignUpPartner(route.params.studentPartnerOrgKey)
  if (signUpPartner) {
    studentPartner.value = signUpPartner
    partnerKey.value = signUpPartner.key
  }

  const queryParams = route.query
  if (shouldUseParentGuardianSignUpFlow(queryParams)) {
    useParentGuardianSignUpFlow.value = true
  }

  clearIsSSOSignUpRedirect()
  if (isFailureRedirect()) {
    restoreFailedSsoSignUp(queryParams)
  } else if (route.query['isCleverStudentEmailRedirect'] === 'true') {
    isCleverStudentRedirect.value = true
    step.value = 'account'
  } else if (isReferred.value) {
    step.value = 'referred'
  } else {
    eligibilityPage(queryParams)
  }

  if (queryParams['utm_source'] === 'collegeconfidential') {
    isCollegeConfidential.value = true
  }

  if (queryParams['partner']) {
    partnerKey.value = queryParams['partner']
    applyBigFuturePartner()
  }

  const isDomestic = await isDomesticIpAddress()
  if (!isDomestic) return internationalPage()

  if (hasIneligibleStudentFlag()) {
    AnalyticsService.captureEvent(
      EVENTS.INELIGIBLE_STUDENT_RETURNED_TO_SIGN_UP,
      {
        partnerKey: partnerKey.value,
      }
    )
  }
})
</script>

<style lang="scss" scoped>
p.small-paragraph {
  color: $c-soft-black;
  font-size: 14px;
  margin-top: 25px;
}

.uc-form-text {
  margin-top: 10px;

  &.below {
    margin-top: 20px;
  }
}

.break-line-container {
  margin-top: 16px;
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
.google {
  display: flex;
  flex-direction: row;
  :deep(svg) {
    margin-right: 0.4em;
    height: 100%;
  }
}
</style>
