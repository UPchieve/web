import type { ShareInfoFieldKey } from '@/consts'
import type { VolunteerPublicProfileStatsPublic } from '@upchieve/api-contracts/sessions'
import type { LegacyUserPublic } from '@/types/users'

export interface ShareableVolunteerData {
  occupations?: string[]
  numSessionsTutored: number
  numStudentsTutored: number
  totalHoursTutored: number
}

export function volunteerDataFromUser(
  user:
    | Pick<
        LegacyUserPublic,
        | 'occupation'
        | 'numSessionsTutored'
        | 'uniqueStudentsHelpedCount'
        | 'hoursTutored'
      >
    | null
    | undefined
): ShareableVolunteerData {
  return {
    occupations: user?.occupation ?? [],
    numSessionsTutored: user?.numSessionsTutored ?? 0,
    numStudentsTutored: user?.uniqueStudentsHelpedCount ?? 0,
    totalHoursTutored: user?.hoursTutored ?? 0,
  }
}

export function toPublicProfileInfoShared(
  data: ShareableVolunteerData,
  fields: ShareInfoFieldKey[]
): VolunteerPublicProfileStatsPublic {
  const allInfo: VolunteerPublicProfileStatsPublic = {
    occupation: data.occupations,
    numSessionsTutored: data.numSessionsTutored,
    numStudentsHelped: data.numStudentsTutored,
    totalVolunteerHours: data.totalHoursTutored,
  }
  return Object.fromEntries(fields.map((key) => [key, allInfo[key]]))
}
