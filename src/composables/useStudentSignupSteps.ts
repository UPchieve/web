import { ref } from 'vue'
import { useRouter } from 'vue-router'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

export type StudentSignupStep =
  | ''
  | 'eligibility'
  | 'referred'
  | 'eligible'
  | 'ineligible'
  | 'parentGuardianConfirmation'
  | 'account'
  | 'international'

export function useStudentSignupSteps() {
  const router = useRouter()
  const step = ref<StudentSignupStep>('')

  async function isDomesticIpAddress() {
    try {
      await NetworkService.checkIpAddress()
      return true
    } catch {
      return false
    }
  }

  function internationalPage() {
    step.value = 'international'
    router.replace('/sign-up/student/international')
  }

  async function accountPage() {
    step.value = 'account'
    router.replace('/sign-up/student/account')
    const isDomestic = await isDomesticIpAddress()
    if (!isDomestic) return internationalPage()
  }

  function ineligibleContinue() {
    AnalyticsService.captureEvent(EVENTS.STUDENT_CLICKED_STUDENT_ACCESS_PAGE)
    window.location.href = 'https://upchieve.org/request-access'
  }

  return {
    step,
    isDomesticIpAddress,
    internationalPage,
    accountPage,
    ineligibleContinue,
  }
}
