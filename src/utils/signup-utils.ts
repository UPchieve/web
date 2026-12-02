import { useFeatureFlagsStore } from '@/stores/feature-flags'

export function getLabelPrefix(isParentGuardian: boolean) {
  return isParentGuardian ? "Child's " : ''
}
export function getFormLabelIdentifierPossessive(isParentGuardian: boolean) {
  if (isParentGuardian && useNewSignUpFlow()) {
    return "your child's"
  }
  if (isParentGuardian) {
    return "the student's"
  }
  return 'your'
}

export function getFormLabelIdentifier(isParentGuardian: boolean) {
  if (isParentGuardian && useNewSignUpFlow()) {
    return 'your child'
  }
  if (isParentGuardian) {
    return 'the student'
  }
  return 'you'
}

export function getFormQuestionIdentifier(isParentGuardian: boolean) {
  if (isParentGuardian && useNewSignUpFlow()) {
    return 'Is your child'
  }
  if (isParentGuardian) {
    return 'Is the student'
  }
  return 'Are you'
}

export function getFormAddressee(isParentGuardian: boolean) {
  return isParentGuardian ? 'Parent/Guardian' : 'Student'
}

export function getIneligibleCanAppealText(isParentGuardian: boolean) {
  return `We just need ${isParentGuardian ? 'you' : 'your parent/guardian'} to answer some more questions first!`
}

function useNewSignUpFlow() {
  return useFeatureFlagsStore().useNewSignUpFlow
}
