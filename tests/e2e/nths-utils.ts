import { faker } from '@faker-js/faker'
import {
  createVolunteer,
  withCertifications,
  type DbClient,
  type VolunteerOptions,
  type VolunteerUser,
} from './utils'
import { VolunteerOccupations } from '@/services/VolunteerService'

export type NTHSChapter = {
  groupId: string
  name: string
  inviteCode: string
}

export const createNthsChapter = async (
  dbClient: DbClient,
  args: { presidentId: string; createdAt?: Date }
): Promise<NTHSChapter> => {
  const name = `NTHS Chapter ${faker.string.alphanumeric(10)}`
  // The invite page uppercases the code in its URL, and the lookup is exact.
  const inviteCode = faker.string.alpha({ length: 6, casing: 'upper' })
  const { rows } = await dbClient.query(
    `INSERT INTO nths_groups (id, name, key, invite_code, created_at)
       VALUES (generate_ulid(), $1, $2, $3, $4)
     RETURNING id`,
    [
      name,
      name.split(' ').join('-').toLowerCase(),
      inviteCode,
      args.createdAt ?? new Date(),
    ]
  )
  const groupId = rows[0].id

  await dbClient.query(
    `INSERT INTO nths_group_members (nths_group_id, user_id, title)
       VALUES ($1, $2, 'President')`,
    [groupId, args.presidentId]
  )
  await dbClient.query(
    `INSERT INTO nths_group_member_roles (user_id, nths_group_id, role_id)
     SELECT $1, $2, roles.id FROM nths_group_roles roles WHERE roles.name = 'admin'`,
    [args.presidentId, groupId]
  )

  return { groupId, name, inviteCode }
}

export const createCoach = async (
  dbClient: DbClient,
  profile: VolunteerOptions = {}
): Promise<VolunteerUser> => {
  const coach = await createVolunteer(dbClient, profile)

  // A volunteer with no certifications is an autoflow user, who never reaches
  // the dashboard the login helper waits for.
  await withCertifications(dbClient, {
    userId: coach.id,
    certificationNames: ['prealgebra'],
  })

  return coach
}

export const createHighSchoolCoach = async (
  dbClient: DbClient
): Promise<VolunteerUser> => {
  const coach = await createCoach(dbClient)
  await dbClient.query(
    `INSERT INTO volunteer_occupations (user_id, occupation) VALUES ($1, $2)`,
    [coach.id, VolunteerOccupations.HIGH_SCHOOL_STUDENT]
  )

  return coach
}

export type NthsPresidentOptions = {
  chapterCreatedAt?: Date
  hasRenewed?: boolean
}

export const createNthsPresident = async (
  dbClient: DbClient,
  { chapterCreatedAt, hasRenewed = true }: NthsPresidentOptions = {}
): Promise<{ president: VolunteerUser; chapter: NTHSChapter }> => {
  const president = await createHighSchoolCoach(dbClient)

  const chapter = await createNthsChapter(dbClient, {
    presidentId: president.id,
    createdAt: chapterCreatedAt,
  })

  // These existing HQ scenarios start after the president's orientation.
  await dbClient.query(
    `INSERT INTO nths_group_actions (nths_group_id, nths_action_id)
     SELECT $1, id FROM nths_actions WHERE name = 'ATTENDED ORIENTATION'`,
    [chapter.groupId]
  )

  // Unrenewed, a chapter shows its president the renewal banner for part of the year.
  if (hasRenewed) {
    await renewNthsChapter(dbClient, {
      groupId: chapter.groupId,
      userId: president.id,
    })
  }

  return { president, chapter }
}

// Last year's renewal is still the open one until 12:00 UTC on January 1.
const renewNthsChapter = async (
  dbClient: DbClient,
  args: { groupId: string; userId: string }
) => {
  const year = new Date().getUTCFullYear()
  await dbClient.query(
    `INSERT INTO nths_group_renewal_candidates (nths_group_id, user_id, school_year_starts_on)
       VALUES ($1, $2, $3), ($1, $2, $4)`,
    [args.groupId, args.userId, `${year - 1}-07-01`, `${year}-07-01`]
  )
}

export const approveNthsApplication = async (
  dbClient: DbClient,
  userId: string
) => {
  await dbClient.query(
    `INSERT INTO nths_candidate_applications (user_id, status, decided_at, activated_at)
       VALUES ($1, 'approved', now(), now())`,
    [userId]
  )
}

export const schoolAffiliationStatusOf = async (
  dbClient: DbClient,
  groupId: string
): Promise<string | undefined> => {
  const { rows } = await dbClient.query(
    `SELECT statuses.name
       FROM nths_group_school_affiliation aff
       JOIN nths_school_affiliation_statuses statuses
         ON statuses.id = aff.nths_school_affiliation_status_id
      WHERE aff.nths_group_id = $1`,
    [groupId]
  )
  return rows[0]?.name
}

export type NthsMemberOptions = {
  groupId: string
  roleName?: 'admin' | 'member'
  occupation?: VolunteerOccupations
}

// getGroupMembers and the roster both need the role row, so a member without
// one is invisible to the API.
export const addNthsMember = async (
  dbClient: DbClient,
  options: NthsMemberOptions
): Promise<VolunteerUser> => {
  const member = await createVolunteer(dbClient, {
    onboarded: true,
    approved: true,
  })

  await withCertifications(dbClient, {
    userId: member.id,
    certificationNames: ['prealgebra'],
  })
  await dbClient.query(
    `INSERT INTO volunteer_occupations (user_id, occupation) VALUES ($1, $2)`,
    [member.id, options.occupation ?? VolunteerOccupations.HIGH_SCHOOL_STUDENT]
  )
  const joinedAt = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  await dbClient.query(
    `INSERT INTO nths_group_members (nths_group_id, user_id, title, joined_at)
       VALUES ($1, $2, NULL, $3)`,
    [options.groupId, member.id, joinedAt.toISOString()]
  )
  await dbClient.query(
    `INSERT INTO nths_group_member_roles (user_id, nths_group_id, role_id)
     SELECT $1, $2, roles.id FROM nths_group_roles roles WHERE roles.name = $3`,
    [member.id, options.groupId, options.roleName ?? 'member']
  )

  return member
}
