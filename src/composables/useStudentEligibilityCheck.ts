import { computed, ref, type Ref } from 'vue'
import { useRouter, type LocationQueryValue } from 'vue-router'
import AuthService from '@/services/AuthService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import {
  getReferredByCode,
  hasIneligibleStudentFlag,
  setIneligibleStudentFlag,
} from '@/services/BrowserStorageService'
import { getResponseError, isErrorWithResponse } from '@/utils/error-utils'
import { EVENTS } from '@/consts'
import type { useBigFutureEmailFlow } from '@/composables/useBigFutureEmailFlow'
import type { useStudentSignupForm } from '@/composables/useStudentSignupForm'
import type { useStudentSignupSteps } from '@/composables/useStudentSignupSteps'

type Form = ReturnType<typeof useStudentSignupForm>
type Steps = Pick<
  ReturnType<typeof useStudentSignupSteps>,
  'step' | 'accountPage' | 'isDomesticIpAddress' | 'internationalPage'
>

export function useStudentEligibilityCheck({
  eligibility,
  credentials,
  errors,
  partnerKey,
  skipEligibilityEmail,
  useParentGuardianSignUpFlow,
  trimCurrentGrade,
  eligibilitySubStep,
  steps,
}: {
  eligibility: Form['eligibility']
  credentials: Form['credentials']
  errors: Ref<string[]>
  partnerKey: Ref<LocationQueryValue | LocationQueryValue[] | undefined>
  skipEligibilityEmail: Ref<boolean>
  useParentGuardianSignUpFlow: Ref<boolean>
  trimCurrentGrade: Form['trimCurrentGrade']
  eligibilitySubStep: ReturnType<
    typeof useBigFutureEmailFlow
  >['eligibilitySubStep']
  steps: Steps
}) {
  const router = useRouter()
  const isCollegeStudent = ref(false)

  const title = computed(() => {
    if (isCollegeStudent.value)
      return "Oops, looks like you're not a middle or high school student!"
    else return "Sorry, we can't verify your eligibility yet."
  })

  async function hasEligibilityFormErrors() {
    errors.value = []

    if (!eligibility.value.highSchool.upchieveId) {
      errors.value.push('You must select a school.')
    }

    if (!eligibility.value.studentEmail && !skipEligibilityEmail.value) {
      errors.value.push('An email address is required.')
    }

    if (!eligibility.value.currentGrade) {
      errors.value.push('You must select your grade level.')
    }

    return !!errors.value.length
  }

  async function submitReferralEligibilityForm() {
    if (await hasEligibilityFormErrors()) return
    steps.accountPage()
  }

  async function submitEligibilityForm() {
    AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_CHECK_MY_ELIGIBILITY, {
      partnerKey: partnerKey.value,
    })

    if (await hasEligibilityFormErrors()) return

    if (hasIneligibleStudentFlag()) {
      AnalyticsService.captureEvent(EVENTS.ELIGIBILITY_INELIGIBLE, {
        partnerKey: partnerKey.value,
        hasLocalStorageIneligible: true,
      })
      steps.step.value = 'ineligible'
      router.replace('/sign-up/student/ineligible')
      return
    }

    NetworkService.checkStudentEligibility({
      // studentEmail and zipCode can be undefined here and are sent as-is.
      email: eligibility.value.studentEmail as string,
      gradeLevel: trimCurrentGrade.value,
      referredByCode: getReferredByCode(),
      schoolId: eligibility.value.highSchool.upchieveId,
      zipCode: eligibility.value.zipCode as string,
    })
      .then(async (response) => {
        const isEligible = response.data.isEligible
        const isExistingUser = response.data.isExistingUser || false

        if (isExistingUser) {
          const redirectUriParams = new URLSearchParams({
            message:
              'Looks like you already have an UPchieve account, please sign in!',
            email: String(eligibility.value.studentEmail),
          })
          router.push('/login?' + redirectUriParams.toString())
          return
        }

        AnalyticsService.captureEvent(
          isEligible
            ? EVENTS.ELIGIBILITY_ELIGIBLE
            : EVENTS.ELIGIBILITY_INELIGIBLE,
          {
            partnerKey: partnerKey.value,
          }
        )
        if (isEligible) {
          credentials.value.email = eligibility.value.studentEmail as string

          // On the parent/guardian flow, eligible users can skip the eligibility screen
          if (useParentGuardianSignUpFlow.value) {
            await AuthService.registerStudent({
              email: eligibility.value.studentEmail,
              firstName: eligibility.value.studentFirstName,
              gradeLevel: trimCurrentGrade.value,
              lastName: eligibility.value.studentLastName,
              parentGuardianEmail: eligibility.value.parentGuardianEmail,
              schoolId: eligibility.value.highSchool.upchieveId,
              // A repeated ?partner gives string[]; the API receives it as-is.
              studentPartnerOrgKey: partnerKey.value as
                | string
                | null
                | undefined,
              zipCode: eligibility.value.zipCode
                ? eligibility.value.zipCode
                : null,
            })
              .then(() => {
                steps.step.value = 'parentGuardianConfirmation'
                AnalyticsService.captureGoogleAnalyticsEvent('student_sign_up')
              })
              .catch((err) => {
                errors.value.push(
                  getResponseError(err) ?? 'Failed: Please try again.'
                )
                if (
                  !(isErrorWithResponse(err) && err.response?.status === 422)
                ) {
                  LoggerService.noticeError(err)
                }
              })
          } else {
            steps.step.value = 'eligible'
            router.replace('/sign-up/student/eligible')
          }
        } else {
          if (response.data.isCollegeStudent) {
            isCollegeStudent.value = true
          }
          // If not eligible, isn't a college student, and is on first eligibility
          // substep, allow the user to try another way to become eligible
          if (
            !isCollegeStudent.value &&
            eligibilitySubStep.value === 'primary'
          ) {
            eligibilitySubStep.value = 'secondary'
            AnalyticsService.captureEvent(
              EVENTS.BIG_FUTURE_STUDENT_SHOWN_ZIP_CODE_ELIGIBILITY_FALL_BACK,
              {
                partnerKey: partnerKey.value,
              }
            )
            return
          }
          steps.step.value = 'ineligible'
          setIneligibleStudentFlag()
          router.replace('/sign-up/student/ineligible')
        }
        const isDomesticIpAddress = await steps.isDomesticIpAddress()
        if (!isDomesticIpAddress) return steps.internationalPage()
      })
      .catch((res) => {
        const error =
          (res as { message?: string }).message ?? 'Unknown server error'
        errors.value.push(error)
      })
  }

  return {
    isCollegeStudent,
    title,
    hasEligibilityFormErrors,
    submitReferralEligibilityForm,
    submitEligibilityForm,
  }
}
