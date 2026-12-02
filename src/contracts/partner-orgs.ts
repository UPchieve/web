import type { Uuid } from '@/types/shared'

export type VolunteerPartnerOrgPublic = {
  key: string
  name: string
  receiveWeeklyHourSummaryEmail: boolean
  domains?: string[]
  deactivated?: boolean
}

export type StudentPartnerOrgPublic = {
  id?: Uuid
  key: string
  name: string
  collegeSignup: boolean
  highSchoolSignup: boolean
  schoolSignupRequired: boolean
  signupCode: string
  isSchool: boolean
  sites?: string[]
  deactivated?: boolean
  schoolId?: string
}

export type StudentPartnerOrgResponse = {
  studentPartner: StudentPartnerOrgPublic & { isManuallyApproved: boolean }
}

export type SponsorOrgPublic = {
  key: string
  name?: string
  schoolIds?: string[]
  studentPartnerOrgKeys?: string[]
  studentPartnerOrgIds?: string[]
}

export type StudentPartnerOrgInstancePublic = {
  name: string
  id: Uuid
  schoolId?: Uuid
  siteName?: string
}

export type VolunteerPartnerOrgResponse = {
  volunteerPartner: VolunteerPartnerOrgPublic
}

export type StudentPartnerOrgsResponse = {
  partnerOrgs: (StudentPartnerOrgPublic & { displayName: string })[]
}

export type VolunteerPartnerOrgsResponse = {
  partnerOrgs: (VolunteerPartnerOrgPublic & { displayName: string })[]
}

export type SponsorOrgsResponse = {
  sponsorOrgs: SponsorOrgPublic[]
}

export type ActivePartnerOrgsResponse = {
  activePartners: StudentPartnerOrgInstancePublic[]
}
