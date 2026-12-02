import type {
  NTHSGroupRoleName,
  NTHSGroupWithMemberInfoPublic,
  NTHSRenewalAcceptResponse as ContractsNTHSRenewalAcceptResponse,
  NTHSSchoolAffiliationStatusName,
  NTHSTitle,
} from '@upchieve/api-contracts/nths-groups'

export type {
  NTHSAcceptanceOutcome,
  NTHSCandidateApplicationStatus,
  NTHSGroupWithRenewalPublic,
  NTHSRenewalPrompt,
  NTHSRenewalPublic,
} from '@upchieve/api-contracts/nths-groups'
export type { NTHSGroupWithMemberInfoPublic, NTHSTitle }
export type Role = NTHSGroupRoleName
export type AffiliationStatus = NTHSSchoolAffiliationStatusName

// NTHSTitle 'Member' means no title.
export const LEADERSHIP_TITLES: readonly NTHSTitle[] = [
  'President',
  'Vice President',
]

export type NTHSMemberUpdate = {
  role?: Role
  title?: NTHSTitle
  isActive?: false
}

export type GroupMember = {
  userId: string
  nthsGroupId: string
  title: NTHSTitle
  roleName: Role
  firstName: string
  lastInitial: string
  accountClosed?: boolean
}

const MS_PER_DAY = 86_400_000

export function tipForDay(tips: string[], date: Date): string | undefined {
  if (!tips.length) return undefined
  const localDay = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY
  )
  return tips[localDay % tips.length]
}

export function isAppPath(link: string) {
  return (
    link.startsWith('/') && !link.startsWith('//') && !/[\\\t\n\r]/.test(link)
  )
}

export const NTHS_RESOURCES_URL = 'https://nationaltutor.org/resources'
export const NTHS_RECRUITMENT_TEMPLATES_URL =
  'https://nationaltutor.org/resources/recruitment-templates'
export const SCHOOL_AFFILIATION_ACTION =
  'MARKED SCHOOL AFFILIATION IN PROGRESS' satisfies NTHSActionName
export const OPTED_OUT_ACTION = 'OPTED OUT' satisfies NTHSActionName

export type NTHSSchoolAffiliationActionName =
  | 'MARKED SCHOOL AFFILIATION IN PROGRESS'
  | 'SUBMITTED ADVISOR CONTACT INFO'
  | 'ADVISOR VERIFIED'
  | 'SCHOOL AFFILIATION DENIED'
  | 'OPTED OUT'

export type NTHSActionName =
  | 'NAMED YOUR TEAM'
  | 'REVIEWED RESOURCES'
  | 'ATTENDED ORIENTATION'
  | 'RECRUITMENT SPRINT'
  | NTHSSchoolAffiliationActionName

export type NTHSGroupAction = { actionName: string }

export type NTHSRenewalAcceptResponse = ContractsNTHSRenewalAcceptResponse & {
  // Optional while frontend and backend releases roll out independently.
  groupActions?: NTHSGroupAction[]
}

export type NTHSRenewalCommitmentKey =
  | 'commitWeeklyHours'
  | 'commitRecruitThreeTutors'
  | 'commitHostFourMeetings'
  | 'commitFortyTutoringHours'
  | 'commitRecruitKnownHighSchoolers'

export type NTHSRenewalCommitments = Record<NTHSRenewalCommitmentKey, true>

export type NTHSAcceptanceReason = 'renewal' | 'step-up'
