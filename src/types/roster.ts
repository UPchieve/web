import type { Uuid } from './shared'

export type RosterStudentsResponse = {
  failed: { email: string; firstName: string; reason?: string }[]
  updated: { id: Uuid; email: string }[]
  created: {
    id: Uuid
    email: string
    firstName: string
    passwordResetToken?: string
    proxyEmail?: string
  }[]
  deactivated: { id: Uuid; email: string }[]
}

export type CleverRosterReport = {
  updatedSchools: {
    [cleverSchoolId: string]: {
      upchieveSchoolId: Uuid
      created: unknown[]
      updated: unknown[]
      skipped: unknown[]
      failed: unknown[]
    }
  }
  failedSchools: { [cleverSchoolId: string]: string }
}

export type CleverRosterResponse = {
  report: CleverRosterReport
}
