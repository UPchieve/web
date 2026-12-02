import type {
  NTHSChapterImpactPublic,
  NTHSChapterRosterMemberPublic,
} from '@upchieve/api-contracts/nths-groups'
import type { useNthsStore } from '@/stores/nths'

export type NTHSGroupInStore = ReturnType<
  typeof useNthsStore
>['NTHSGroups'][number]

type NTHSGroupOverrides = Partial<
  Omit<NTHSGroupInStore, 'groupInfo' | 'memberInfo'>
> & {
  groupInfo?: Partial<NTHSGroupInStore['groupInfo']>
  memberInfo?: Partial<NTHSGroupInStore['memberInfo']>
}

export function nthsGroup(
  overrides: NTHSGroupOverrides = {}
): NTHSGroupInStore {
  const { groupInfo, memberInfo, ...rest } = overrides
  const group: NTHSGroupInStore = {
    groupInfo: {
      id: 'group-123',
      name: 'Test Chapter',
      key: 'test-chapter',
      inviteCode: 'ABC123',
      ...groupInfo,
    },
    memberInfo: {
      title: 'Member',
      joinedAt: '2026-08-01T00:00:00.000Z',
      roleName: 'member',
      ...memberInfo,
    },
    memberTitle: 'Member',
    joinedAt: '2026-08-01T00:00:00.000Z',
    groupId: 'group-123',
    groupName: 'Test Chapter',
    groupKey: 'test-chapter',
    inviteCode: 'ABC123',
    roleName: 'member',
    schoolAffiliationStatus: null,
    hasSchoolOnRecord: false,
    ...rest,
  }
  return group
}

export const NO_PERIOD_ACTIVITY: NTHSChapterRosterMemberPublic['periodHours'] =
  {
    thisWeek: 0,
    lastTwoWeeks: 0,
    thisMonth: 0,
    thisSchoolYear: 0,
    allTime: 0,
  }

export function member(
  overrides: Partial<NTHSChapterRosterMemberPublic> = {}
): NTHSChapterRosterMemberPublic {
  return {
    userId: 'u1',
    firstName: 'Alex',
    lastInitial: 'R',
    roleName: 'member',
    title: 'Member',
    joinedAt: '2026-08-01T00:00:00.000Z',
    trainingComplete: true,
    safetyApproved: true,
    accountClosed: false,
    periodHours: {
      thisWeek: 1,
      lastTwoWeeks: 1.5,
      thisMonth: 2,
      thisSchoolYear: 2.5,
      allTime: 4,
    },
    periodSessions: {
      thisWeek: 2,
      lastTwoWeeks: 2,
      thisMonth: 3,
      thisSchoolYear: 3,
      allTime: 5,
    },
    rangeHours: 0,
    rangeSessions: 0,
    subjects: [],
    studentsHelpedThisYear: 0,
    lastActiveAt: '2026-10-14T00:00:00.000Z',
    ...overrides,
  }
}

const schoolYear = {
  label: '2026–27',
  startsAt: '2026-07-01T00:00:00.000Z',
  endsAt: '2027-07-01T00:00:00.000Z',
}

export function impact(
  overrides: Partial<NTHSChapterImpactPublic> = {}
): NTHSChapterImpactPublic {
  return {
    groupId: 'group-123',
    schoolYear,
    schoolYearToDate: {
      studentsHelped: 6,
      sessionsCompleted: 9,
      hoursTutored: 7.5,
      membersTutoring: 4,
    },
    allTime: { studentsHelped: 6, sessionsCompleted: 12, hoursTutored: 9 },
    goals: { hoursTutored: 40, membersTutoring: 3 },
    official: true,
    ...overrides,
  }
}

export function rosterResponse(members: NTHSChapterRosterMemberPublic[]) {
  return {
    roster: {
      groupId: 'group-123',
      schoolYear,
      members,
    },
  }
}
