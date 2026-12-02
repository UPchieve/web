import { COUNTRIES, US_COUNTRY } from '@/consts'
import { isRecord } from '@/utils/is-record'
import { dayjs } from '@/utils/time-utils'
import { getAcademicYear } from '@/utils/academic-year'
import type {
  NTHSCandidateApplicationStatus,
  NTHSRenewalCommitmentKey,
} from '@/services/NTHSGroupService'
import type { ISODateString, Uuid } from '@/types/shared'

export const HIGH_SCHOOL_GRADES = [
  '9th grade',
  '10th grade',
  '11th grade',
  '12th grade',
]

// Name, city, and state are the filters the admin school search takes, so
// together they narrow NCES down to the handful of rows staff pick from.
export type NTHSUnlistedSchool = {
  name: string
  city: string
  country: string
  state?: string
  region?: string
  website?: string
}

export type NTHSUnlistedSchoolPublic = Omit<NTHSUnlistedSchool, 'country'> & {
  country?: string
}

export type NTHSCandidateApplicationPublic = {
  id: number
  status: NTHSCandidateApplicationStatus
  schoolId?: Uuid
  unlistedSchool?: NTHSUnlistedSchoolPublic
  formVersion: number
  responses: Record<string, unknown>
  decidedAt?: ISODateString
  createdAt: ISODateString
}

export type NTHSCandidateApplicationResponse = {
  application: NTHSCandidateApplicationPublic
}

export type NTHSQuestionType = 'longText' | 'shortText' | 'attestation'

export type NTHSQuestion = {
  key: string
  type: NTHSQuestionType
  label: string
  placeholder?: string
  isRequired?: boolean
}

export function nthsCommitments(
  schoolYearEnd: number
): (NTHSQuestion & { key: NTHSRenewalCommitmentKey })[] {
  return [
    {
      key: 'commitWeeklyHours',
      type: 'attestation',
      label: 'I can spend 1-2 hours a week leading my chapter.',
    },
    {
      key: 'commitRecruitThreeTutors',
      type: 'attestation',
      label: "I'll recruit at least 3 active tutors.",
    },
    {
      key: 'commitHostFourMeetings',
      type: 'attestation',
      label: "I'll host regular chapter meetings.",
    },
    {
      key: 'commitFortyTutoringHours',
      type: 'attestation',
      label: `My chapter will give 40 hours of free tutoring by June ${schoolYearEnd}.`,
    },
    {
      key: 'commitRecruitKnownHighSchoolers',
      type: 'attestation',
      label: "I'll only recruit current high school students.",
    },
  ]
}

export const NTHS_COMMITMENTS = nthsCommitments(getAcademicYear().yearEnd)

// Question keys have to match subway's NTHS_APPLICATION_FIELDS, which rejects
// any key it does not list. Its howDidYouHear comes from the heard-about
// dropdown rather than from a question here.
export const NTHS_APPLICATION_QUESTIONS: NTHSQuestion[] = [
  {
    key: 'whyStartChapter',
    type: 'longText',
    label: 'Why do you want to start a chapter?',
    placeholder: '1-2 sentences',
  },
  {
    key: 'leadershipExperience',
    type: 'longText',
    label: 'When have you led a group or taken charge of something?',
    placeholder: '2-3 sentences',
  },
  {
    key: 'recruitmentIdea',
    type: 'longText',
    label:
      'What is your top idea for recruiting more volunteers from your community, school, or peer group?',
    placeholder: '1-2 sentences or bullet points',
  },
  {
    key: 'motivatingCoaches',
    type: 'longText',
    label:
      'Your chapter needs 40 hours of tutoring combined across its members during the academic year. What do you think will keep your coaches motivated to volunteer consistently?',
    placeholder: '1-2 sentences',
  },
  ...NTHS_COMMITMENTS,
  {
    key: 'coPresidentEmail',
    type: 'shortText',
    label:
      "Co-President's or Vice President's email, if you are applying with one (optional)",
    isRequired: false,
  },
]

export const NTHS_HEARD_ABOUT_OPTIONS = [
  'A friend or classmate',
  'My school',
  'Social media',
  'UPchieve email',
  'Discord',
  'Other',
]

export type NTHSApplicationResponses = Record<string, string | boolean>

export function buildEmptyResponses(): NTHSApplicationResponses {
  return NTHS_APPLICATION_QUESTIONS.reduce((responses, question) => {
    responses[question.key] = question.type === 'attestation' ? false : ''
    return responses
  }, {} as NTHSApplicationResponses)
}

// Keys the applicant left blank are dropped rather than stored empty, so an
// absent answer stays distinguishable from one deliberately left empty.
export function collectResponses(
  responses: NTHSApplicationResponses
): NTHSApplicationResponses {
  return NTHS_APPLICATION_QUESTIONS.reduce((collected, question) => {
    const answer = responses[question.key]
    if (typeof answer === 'string' ? answer.trim() : answer)
      collected[question.key] =
        typeof answer === 'string' ? answer.trim() : answer
    return collected
  }, {} as NTHSApplicationResponses)
}

export type NTHSApplicationDraft = {
  schoolId: string | null
  schoolName: string
  cannotFindSchool: boolean
  unlistedSchool: {
    name: string
    city: string
    country: string
    state: string
    region: string
    website: string
  }
  gradeLevel: string
  heardAbout: string
  responses: NTHSApplicationResponses
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {}
}

// A saved draft can come from an older build or be edited by hand, so only
// fields with the shape this build expects are kept.
export function sanitizeNTHSApplicationDraft(
  saved: unknown
): NTHSApplicationDraft | null {
  if (!saved || typeof saved !== 'object') return null

  const draft = asRecord(saved)
  const savedResponses = asRecord(draft.responses)
  const responses: NTHSApplicationResponses = {}
  for (const question of NTHS_APPLICATION_QUESTIONS) {
    const answer = savedResponses[question.key]
    if (question.type === 'attestation') {
      if (answer === true) responses[question.key] = answer
    } else if (asString(answer)) {
      responses[question.key] = asString(answer)
    }
  }

  const unlisted = asRecord(draft.unlistedSchool)
  const schoolId = asString(draft.schoolId) || null
  const savedState = asString(unlisted.state)
  // A draft with a state and no known country predates the country field, when
  // every unlisted school was in the US.
  const country = COUNTRIES.includes(asString(unlisted.country))
    ? asString(unlisted.country)
    : savedState
      ? US_COUNTRY
      : ''
  return {
    schoolId,
    schoolName: schoolId ? asString(draft.schoolName) : '',
    cannotFindSchool: !schoolId && draft.cannotFindSchool === true,
    unlistedSchool: {
      name: asString(unlisted.name),
      city: asString(unlisted.city),
      country,
      state: savedState,
      region: asString(unlisted.region),
      website: asString(unlisted.website),
    },
    gradeLevel: HIGH_SCHOOL_GRADES.includes(asString(draft.gradeLevel))
      ? asString(draft.gradeLevel)
      : '',
    heardAbout: NTHS_HEARD_ABOUT_OPTIONS.includes(asString(draft.heardAbout))
      ? asString(draft.heardAbout)
      : '',
    responses,
  }
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function upcomingApplicationDeadline(
  closesAt: unknown
): { closesOn: string } | undefined {
  if (typeof closesAt !== 'string') return
  const close = DATE_ONLY.test(closesAt)
    ? dayjs(closesAt).endOf('day')
    : dayjs(closesAt)
  if (!close.isValid() || !close.isAfter(dayjs())) return
  return { closesOn: close.format('MMM D, YYYY') }
}
