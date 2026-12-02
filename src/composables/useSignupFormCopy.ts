import { computed, type Ref } from 'vue'
import * as signupUtils from '@/utils/signup-utils'

export function useSignupFormCopy(isParentGuardian: Ref<boolean>) {
  const getIneligibleCanAppealText = computed(() =>
    signupUtils.getIneligibleCanAppealText(isParentGuardian.value)
  )
  const getFormLabelIdentifierPossessive = computed(() =>
    signupUtils.getFormLabelIdentifierPossessive(isParentGuardian.value)
  )
  const getFormLabelIdentifier = computed(() =>
    signupUtils.getFormLabelIdentifier(isParentGuardian.value)
  )
  const getFormAddressee = computed(() =>
    signupUtils.getFormAddressee(isParentGuardian.value)
  )

  return {
    getIneligibleCanAppealText,
    getFormLabelIdentifierPossessive,
    getFormLabelIdentifier,
    getFormAddressee,
  }
}
