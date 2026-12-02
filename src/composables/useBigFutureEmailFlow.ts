import { ref, watch, type Ref } from 'vue'
import { storeToRefs } from 'pinia'
import type { LocationQueryValue } from 'vue-router'
import AnalyticsService from '@/services/AnalyticsService'
import NetworkService from '@/services/NetworkService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { BIG_FUTURE_INTRO_COPY, EVENTS } from '@/consts'
import type {
  StudentEligibilityForm,
  useStudentSignupForm,
} from '@/composables/useStudentSignupForm'

type EligibilitySubStep = '' | 'primary' | 'secondary'

export function useBigFutureEmailFlow({
  cannotSubmitForm,
  eligibility,
  errors,
  partnerKey,
  skipEligibilityEmail,
  v$,
}: {
  cannotSubmitForm: ReturnType<typeof useStudentSignupForm>['cannotSubmitForm']
  eligibility: Ref<StudentEligibilityForm>
  errors: Ref<string[]>
  partnerKey: Ref<LocationQueryValue | LocationQueryValue[] | undefined>
  skipEligibilityEmail: Ref<boolean>
  v$: ReturnType<typeof useStudentSignupForm>['v$']
}) {
  const { eligibilityEmail, isBigFutureEmailFirstFlowActive } = storeToRefs(
    useFeatureFlagsStore()
  )
  const showBigFutureEmailFirstFlow = ref(false)
  const showBigFutureUpdatedEligibilityIntroCopy = ref(false)
  const isEmailEligibilityHidden = ref(false)
  const eligibilitySubStep = ref<EligibilitySubStep>('')
  const bigFutureIntroCopy = BIG_FUTURE_INTRO_COPY

  function applyBigFuturePartner() {
    if (
      partnerKey.value === 'bigfuture' &&
      isBigFutureEmailFirstFlowActive.value
    ) {
      showBigFutureEmailFirstFlow.value = true
      isEmailEligibilityHidden.value = true
      AnalyticsService.captureEvent(
        EVENTS.BIG_FUTURE_STUDENT_SAW_EMAIL_ONLY_FLOW,
        {
          partnerKey: partnerKey.value,
        }
      )
    }

    skipEligibilityEmail.value =
      eligibilityEmail.value && partnerKey.value === 'bigfuture'
    if (skipEligibilityEmail.value) {
      AnalyticsService.captureEvent(EVENTS.SKIPPING_ELIGIBILITY_EMAIL)
    }

    if (partnerKey.value === 'bigfuture') {
      eligibilitySubStep.value = 'primary'
      skipEligibilityEmail.value = true
      AnalyticsService.captureEvent(
        EVENTS.BIG_FUTURE_STUDENT_SAW_GRADE_AND_SCHOOL_ONLY_FLOW,
        {
          partnerKey: partnerKey.value,
        }
      )
    }
  }

  function saveEmail() {
    // skipEligibilityEmail makes studentEmail optional, so it can be empty or unset here; the request still goes out.
    return NetworkService.saveBigFutureEmailForStudy(
      eligibility.value.studentEmail as string
    )
  }

  async function submitBigFutureEmail() {
    errors.value = []
    AnalyticsService.captureEvent(
      EVENTS.BIG_FUTURE_SUBMITTED_EMAIL_IN_EMAIL_ONLY_FLOW,
      {
        partnerKey: partnerKey.value,
      }
    )
    if (!eligibility.value.studentEmail && !skipEligibilityEmail.value) {
      errors.value.push('An email address is required.')
    }

    try {
      await saveEmail()
      showBigFutureEmailFirstFlow.value = false
      showBigFutureUpdatedEligibilityIntroCopy.value = true
    } catch (res) {
      const { body } = res as { body?: { err?: string; message?: string } }
      const error =
        (body && (body.err || body.message)) || 'Unknown server error'
      errors.value.push(error)
    }
  }

  async function submitTypedBigFutureEmail() {
    try {
      await saveEmail()
    } catch {
      // The save fires on every valid keystroke; the explicit submit reports errors.
    }
  }

  watch(
    () => eligibility.value.studentEmail,
    async () => {
      if (
        !cannotSubmitForm(v$.value.eligibility.studentEmail) &&
        isBigFutureEmailFirstFlowActive.value &&
        partnerKey.value === 'bigfuture'
      ) {
        await submitTypedBigFutureEmail()
      }
    }
  )

  return {
    showBigFutureEmailFirstFlow,
    showBigFutureUpdatedEligibilityIntroCopy,
    isEmailEligibilityHidden,
    eligibilitySubStep,
    bigFutureIntroCopy,
    submitBigFutureEmail,
    applyBigFuturePartner,
  }
}
