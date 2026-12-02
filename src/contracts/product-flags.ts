import type { ImpactStudyCampaign } from '@/types'
import type { ISODateString, Uuid } from '@/types/shared'

export type UserProductFlagsPublic = {
  userId: Uuid
  gatesQualified: boolean
  fallIncentiveEnrollmentAt?: ISODateString
  impactStudyEnrollmentAt?: ISODateString
  impactStudyCampaigns?: Record<string, ImpactStudyCampaign>
  shareInfoModalDismissedAt?: ISODateString
}

export type UserProductFlagsResponse = {
  flags?: UserProductFlagsPublic
}

export type ImpactStudyEnrollmentResponse = {
  impactStudyEnrollmentAt?: ISODateString
}
