import type { Uuid } from '@/types/shared'

export type CheckEligibilityPublic = {
  message?: string
  isEligible: boolean
  isCollegeStudent?: boolean
  isExistingUser?: boolean
}

export type IsEligibleResponse = {
  isEligible: boolean
}

export type SchoolPublic = {
  id: Uuid
  upchieveId: Uuid
  name: string
  districtName: string | null | undefined
  city: string | undefined
  state: string
}

export type SchoolSearchResponse = {
  results: SchoolPublic[]
}

export type StudentSignupSourcesPublic = {
  id: number
  name: string
}

export type StudentSignupSourceResponse = {
  signupSources?: StudentSignupSourcesPublic[]
}
