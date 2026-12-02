import type { Uuid } from './shared'

export type AdminSchool = {
  id: Uuid
  ncesId?: string
  name: string
  city: string
  state: string
  zip?: string
  district?: string
  isAdminApproved: boolean
  isApproved?: boolean
  isPartner: boolean
  schoolYear?: string
  isSchoolWideTitle1?: boolean
  title1SchoolStatus?: string
  nationalSchoolLunchProgram?: string
  totalStudents?: number
  nslpDirectCertification?: number
  frlEligible?: number
}

export type AdminSchoolResponse = {
  school: AdminSchool
}

export type AdminSchoolsResponse = {
  isLastPage: boolean
  totalCount: number
  schools: AdminSchool[]
}

export type PartnerSchool = {
  schoolName: string
  partnerKey?: string
  partnerSites?: string[]
  schoolId: Uuid
}
