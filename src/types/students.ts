import type { PastVolunteerPublic } from '@upchieve/api-contracts/students'
import type { ISODateString } from './shared'

export type PastVolunteerAvailability = {
  windows: { start: ISODateString; end: ISODateString }[]
}

export type PastVolunteer = PastVolunteerPublic & {
  availability?: PastVolunteerAvailability
}

export type PastVolunteersResponse = { pastVolunteers: PastVolunteer[] }

export type {
  PastVolunteerSessionPublic as PastVolunteerSession,
  VolunteerStatusesResponse,
  RemainingFavoriteAmountResponse,
  IsFavoriteVolunteerResponse,
} from '@upchieve/api-contracts/students'
