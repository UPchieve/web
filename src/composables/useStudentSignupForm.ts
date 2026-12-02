import { computed, ref, type Ref } from 'vue'
import { useVuelidate, type BaseValidation } from '@vuelidate/core'
import {
  email,
  helpers,
  maxLength,
  minLength,
  required,
  requiredIf,
} from '@vuelidate/validators'
import type { SchoolPublic } from '@upchieve/api-contracts/eligibility'

const PASSWORD_PATTERN = /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.{8,})/

type ValidationErrors = Pick<BaseValidation, '$errors' | '$silentErrors'>

export type StudentEligibilityForm = {
  // Assigned from the route query after a failed Google redirect, so it can be missing.
  currentGrade: string | undefined
  // The autocomplete's "can't find school" item is stored as-is when picked.
  highSchool:
    | Partial<SchoolPublic>
    | { cantFindSchool: true; upchieveId?: undefined }
  zipCode: string | undefined
  studentFirstName?: string
  studentLastName?: string
  studentEmail?: string
  parentGuardianEmail?: string
  // Set only by a failed Google sign-up redirect.
  email?: string
}

export function useStudentSignupForm({
  skipEligibilityEmail,
  useParentGuardianSignUpFlow,
}: {
  skipEligibilityEmail: Ref<boolean>
  useParentGuardianSignUpFlow: Ref<boolean>
}) {
  const eligibility = ref<StudentEligibilityForm>({
    currentGrade: '',
    highSchool: {},
    zipCode: '',
    studentFirstName: '',
    studentLastName: '',
    studentEmail: '',
    parentGuardianEmail: '',
  })
  const credentials = ref({ email: '', password: '' })
  const profile = ref({ firstName: '', lastName: '' })

  const rules = computed(() => ({
    eligibility: {
      currentGrade: { required: helpers.withMessage('Required', required) },
      highSchool: { required: helpers.withMessage('Required', required) }, // @TODO rename highSchool -> school
      zipCode: {
        required: helpers.withMessage('Required', required),
        minLength: helpers.withMessage(
          'Must be 5 characters long',
          minLength(5)
        ),
        maxLength: helpers.withMessage(
          'Must be 5 characters long',
          maxLength(5)
        ),
      },
      studentEmail: {
        required: helpers.withMessage(
          'Required',
          requiredIf(!skipEligibilityEmail.value)
        ),
        email: helpers.withMessage('Not a valid email address', email),
      },
      parentGuardianEmail: {
        required: helpers.withMessage(
          'Required',
          requiredIf(useParentGuardianSignUpFlow.value)
        ),
        email: helpers.withMessage('Not a valid email address', email),
      },
      studentFirstName: {
        required: helpers.withMessage(
          'Required',
          requiredIf(useParentGuardianSignUpFlow.value)
        ),
      },
      studentLastName: {
        required: helpers.withMessage(
          'Required',
          requiredIf(useParentGuardianSignUpFlow.value)
        ),
      },
    },
    profile: {
      firstName: { required: helpers.withMessage('Required', required) },
      lastName: { required: helpers.withMessage('Required', required) },
    },
    credentials: {
      email: {
        required: helpers.withMessage('Required', required),
        email: helpers.withMessage('Not a valid email address', email),
      },
      password: {
        required: helpers.withMessage('Required', required),
        isPasswordValid: helpers.regex(PASSWORD_PATTERN),
      },
    },
  }))

  const v$ = useVuelidate(rules, { eligibility, profile, credentials })

  // "8th grade" --> "8th"
  const trimCurrentGrade = computed(() => {
    const grade = eligibility.value.currentGrade
    if (typeof grade !== 'string') {
      throw new TypeError('currentGrade is not a string')
    }
    return grade.split(' ')[0]
  })

  function hasFormValidationError(el: ValidationErrors) {
    return !!el.$errors.length
  }

  function cannotSubmitForm(el: ValidationErrors) {
    return !!el.$errors.length || !!el.$silentErrors.length
  }

  function getFormValidationError(el: ValidationErrors) {
    return el.$errors.map((e) => e.$message).join(', ')
  }

  return {
    eligibility,
    credentials,
    profile,
    v$,
    trimCurrentGrade,
    hasFormValidationError,
    cannotSubmitForm,
    getFormValidationError,
  }
}
