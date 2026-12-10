import type { DAYS, HOURS } from '@/constants/availability'

export type DAYS = (typeof DAYS)[number]
export type HOURS = (typeof HOURS)[number]

export type AvailabilityDay = {
  [hour in HOURS]: boolean
}

export type Availability = {
  [day in DAYS]: AvailabilityDay
}

export type AvailabilitySharingDecision = 'share' | 'keep_private' | 'dismissed'

export type AvailabilitySharingPreference = {
  canOptIn: boolean
  hasHours: boolean
  sharing: boolean
  hasHandledSharingPrompt: boolean
}

export type {
  HeatMap,
  WaitTimeHeatMapResponse,
} from '@upchieve/api-contracts/stats'
