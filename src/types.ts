import type { ISODateString } from '@/types/shared'

export type ImpactStudyCampaign = {
  id: string
  surveyId: number
  viewCount: number
  maxViewCount: number
  rewardAmount?: number
  submittedAt?: ISODateString
  launchedAt?: ISODateString
  createdAt: ISODateString
}
