import { ref, type Ref } from 'vue'
import {
  useRoute,
  useRouter,
  type LocationQuery,
  type LocationQueryValue,
} from 'vue-router'
import AuthService from '@/services/AuthService'
import { isNetworkError } from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import config from '@/config'
import {
  clearReferredByCode,
  getReferredByCode,
  setIsSSOSignUpRedirect,
} from '@/services/BrowserStorageService'
import { EVENTS } from '@/consts'
import type { useStudentSignupForm } from '@/composables/useStudentSignupForm'
import type { StudentSignupStep } from '@/composables/useStudentSignupSteps'
import type { SsoLinkRequiredResponse } from '@upchieve/api-contracts/auth'

type Form = ReturnType<typeof useStudentSignupForm>

export function useStudentAccountSignup({
  eligibility,
  credentials,
  profile,
  trimCurrentGrade,
  partnerKey,
  errors,
  step,
}: {
  eligibility: Form['eligibility']
  credentials: Form['credentials']
  profile: Form['profile']
  trimCurrentGrade: Form['trimCurrentGrade']
  partnerKey: Ref<LocationQueryValue | LocationQueryValue[] | undefined>
  errors: Ref<string[]>
  step: Ref<StudentSignupStep>
}) {
  const route = useRoute()
  const router = useRouter()
  const isSubmittingAccountForm = ref(false)

  function restoreFailedSsoSignUp(query: LocationQuery) {
    // Knowingly wrong for a repeated key or a bare `?key` (string[] or null): values are copied raw to match the old behavior, and the form fields are typed string.
    const raw = query as Record<string, string>
    eligibility.value = {
      currentGrade: raw['gradeLevel'],
      highSchool: {
        upchieveId: raw['schoolId'],
      },
      zipCode: raw['zipCode'],
      email: raw['email'],
    }
    partnerKey.value = query['studentPartnerOrgKey']
    credentials.value.email = raw['email']
    errors.value.push(
      raw['error'] ??
        'Failed to sign up with Google. Please use password instead.'
    )
    step.value = 'account'
  }

  function hasAccountFormErrors(isEmailOnly?: boolean) {
    errors.value = []

    if (isEmailOnly) {
      if (!credentials.value.email) {
        errors.value.push('Your email is required.')
      }
    } else {
      if (!profile.value.firstName || !profile.value.lastName) {
        errors.value.push('You must enter your first and last name.')
      }
      if (!credentials.value.password) {
        errors.value.push('A password is required.')
      }
    }

    return !!errors.value.length
  }

  async function submitAccountForm(isEmailOnly?: boolean) {
    isSubmittingAccountForm.value = true
    if (hasAccountFormErrors(isEmailOnly)) {
      isSubmittingAccountForm.value = false
      return
    }

    try {
      const data = {
        email: credentials.value.email,
        firstName: profile.value.firstName,
        gradeLevel: trimCurrentGrade.value || undefined,
        lastName: profile.value.lastName,
        password: credentials.value.password,
        referredByCode: getReferredByCode(),
        schoolId: eligibility.value.highSchool.upchieveId,
        // Knowingly wrong when the query key repeats (string[]): sent raw to match the old behavior.
        studentPartnerOrgKey: partnerKey.value as string | null | undefined,
        validator:
          (route.query.validator as string | null | undefined) || undefined,
        zipCode: eligibility.value.zipCode ? eligibility.value.zipCode : null,
      }
      await AuthService.registerStudent(data)
      AnalyticsService.captureGoogleAnalyticsEvent('student_sign_up')
      clearReferredByCode()
      router.replace('/verify')
    } catch (e) {
      const linkProvider =
        isNetworkError(e) && e.status === 409
          ? (e.responseData as SsoLinkRequiredResponse | undefined)
              ?.linkProvider
          : undefined
      if (linkProvider) {
        router.replace(
          '/login?' + new URLSearchParams({ linkProvider }).toString()
        )
        return
      }
      const errorMsg =
        (isNetworkError(e) ? e.serverMessage : undefined) ??
        'Failed: Please try again.'
      errors.value.push(errorMsg)
      if (errorMsg && errorMsg.match(/^Password/)) {
        AnalyticsService.captureEvent(EVENTS.STUDENT_ENTERED_INVALID_PASSWORD)
      }
      if (!(isNetworkError(e) && e.status === 422)) {
        LoggerService.noticeError(e)
      }
    } finally {
      isSubmittingAccountForm.value = false
    }
  }

  function signUpWithGoogle() {
    AnalyticsService.captureEvent(EVENTS.USER_CLICKED_SIGN_UP_WITH_GOOGLE)
    setIsSSOSignUpRedirect()
    const data: Record<string, unknown> = {
      email: eligibility.value.studentEmail,
      errorRedirect: '/sign-up/student/account',
      gradeLevel: trimCurrentGrade.value,
      isLogin: false,
      provider: 'google',
      referredByCode: getReferredByCode(),
      schoolId: eligibility.value.highSchool.upchieveId,
      studentPartnerOrgKey: partnerKey.value,
      zipCode: eligibility.value.zipCode,
    }
    // Allow for the provider to populate the email
    if (!eligibility.value.email) {
      delete data.email
    }
    if (!eligibility.value.zipCode) {
      delete data.zipCode
    }
    const params = new URLSearchParams(
      Object.entries(data).map(([key, value]) => [key, String(value)])
    ).toString()
    const url = `${config.serverRoot}/auth/sso?${params}`
    window.location.replace(url)
  }

  return {
    isSubmittingAccountForm,
    restoreFailedSsoSignUp,
    submitAccountForm,
    signUpWithGoogle,
  }
}
