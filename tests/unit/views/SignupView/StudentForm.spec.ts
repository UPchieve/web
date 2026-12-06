import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import StudentForm from '@/views/SignupView/StudentForm.vue'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import config from '@/config'
import type { SchoolPublic } from '@upchieve/api-contracts/eligibility'
import type { NewUserPublic } from '@upchieve/api-contracts/users'
import type { StudentPartnerOrgPublic } from '@/contracts/partner-orgs'
import vuetify from '@/plugins/vuetify'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'
import LoggerService from '@/services/LoggerService'
import { beforeEnter } from '@/services/SignUpService/StudentSignUpService'
import {
  EVENTS,
  INELIGIBLE_LOCAL_STORAGE_KEY,
  POSTHOG_FEATURE_FLAGS,
} from '@/consts'

const GRADE = '[data-testid="student-grade-select"]'
const SCHOOL_INPUT = '[data-testid="student-school-autocomplete"]'
const SCHOOL_RESULT = '[data-testid="school-result"]'
const ZIP = '[data-testid="student-zipcode-input"]'
const EMAIL = '[data-testid="student-email-input"]'
const PARENT_EMAIL = '[data-testid="parent-guardian-email-input"]'
const PARENT_FIRST_NAME = '[data-testid="pg-student-first-name-input"]'
const PARENT_LAST_NAME = '[data-testid="pg-student-last-name-input"]'
const BIG_FUTURE_EMAIL_FORM = '[data-testid="big-future-email-form"]'
const SUBMIT = '[data-testid="eligibility-form-submit-btn"]'
const FIRST_NAME = '[data-testid="student-first-name-input"]'
const LAST_NAME = '[data-testid="student-last-name-input"]'
const PASSWORD = '[data-testid="student-password-input"]'
const CREATE_ACCOUNT = '[data-testid="create-account-btn"]'
const ERRORS = '[data-testid="form-errors"]'
const ACCOUNT_FORM = '[data-testid="account-form"]'
const ERROR_CAPTION = '[data-testid="text-field-error"]'

const SCHOOL: SchoolPublic = {
  id: 'school-1-id',
  districtName: undefined,
  upchieveId: 'school-1',
  name: 'Central High',
  city: 'Denver',
  state: 'CO',
}
const PARTNER: StudentPartnerOrgPublic = {
  key: 'stu-partner',
  name: 'StuPartner',
  collegeSignup: false,
  highSchoolSignup: true,
  schoolSignupRequired: false,
  signupCode: '',
  isSchool: false,
}
const CODE_ORG: StudentPartnerOrgPublic = {
  ...PARTNER,
  key: 'code-org',
  name: 'CDO',
}
const PARTNERS = [PARTNER, CODE_ORG]

const REGISTRATION_REJECTIONS: [string, () => unknown, string, number][] = [
  [
    '422 with an error',
    () => networkErrorFromServer(422, { err: 'Email taken' }),
    'Email taken',
    0,
  ],
  [
    '422 without an error',
    () => networkErrorFromServer(422, {}),
    'Failed: Please try again.',
    0,
  ],
  [
    '500',
    () => networkErrorFromServer(500, {}),
    'Failed: Please try again.',
    1,
  ],
  ['network failure', () => networkFailure(), 'Failed: Please try again.', 1],
]

// the real FormSelect is an ion-select, so a click on the stub picks 9th grade
const FormSelectStub = defineComponent({
  emits: ['update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h('button', {
        type: 'button',
        onClick: () => emit('update:modelValue', '9th grade'),
      })
  },
})

type Fields = {
  grade?: boolean
  school?: boolean
  zip?: string
  email?: string
  parentFirstName?: string
  parentLastName?: string
  parentEmail?: string
}

let wrapper: VueWrapper
let router: ReturnType<typeof createRouter>

async function mountForm({
  path = '/sign-up/student/eligibility',
  query = {},
  partner,
}: {
  path?: string
  query?: Record<string, string>
  partner?: StudentPartnerOrgPublic
} = {}) {
  if (partner) {
    query = { ...query, partner: partner.key }
  }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/sign-up/:userType?/:step?',
        name: 'SignupView',
        component: { render: () => null },
        beforeEnter,
      },
      { path: '/:pathMatch(.*)*', component: { render: () => null } },
    ],
  })
  await router.push({ path, query })
  await router.isReady()
  wrapper = mount(StudentForm, {
    global: {
      plugins: [router, vuetify],
      stubs: { FormSelect: FormSelectStub },
    },
  })
  await flushPromises()
  return wrapper
}

async function typeSchool(text: string) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await wrapper.find(SCHOOL_INPUT).setValue(text)
  await vi.advanceTimersByTimeAsync(500)
  vi.useRealTimers()
  await flushPromises()
}

async function fillEligibility({
  grade = true,
  school = true,
  zip = '12345',
  email = 'student@example.com',
  parentFirstName = '',
  parentLastName = '',
  parentEmail = '',
}: Fields = {}) {
  if (grade) {
    await wrapper.find(GRADE).trigger('click')
  }
  if (school) {
    await typeSchool('Cen')
    await wrapper.find(SCHOOL_RESULT).trigger('click')
  }
  if (zip) {
    await wrapper.find(ZIP).setValue(zip)
  }
  if (email) {
    await wrapper.find(EMAIL).setValue(email)
  }
  if (parentFirstName) {
    await wrapper.find(PARENT_FIRST_NAME).setValue(parentFirstName)
  }
  if (parentLastName) {
    await wrapper.find(PARENT_LAST_NAME).setValue(parentLastName)
  }
  if (parentEmail) {
    await wrapper.find(PARENT_EMAIL).setValue(parentEmail)
  }
}

async function submitEligibility() {
  await wrapper.find('[data-testid="eligibility-form"]').trigger('submit')
  await flushPromises()
}

async function reachAccountStep() {
  await mountForm()
  await fillEligibility()
  await submitEligibility()
  await wrapper.find('[data-testid="eligible-continue-btn"]').trigger('click')
  await flushPromises()
}

async function fillAccount(password = 'Abcdef12') {
  await wrapper.find(FIRST_NAME).setValue('Test')
  await wrapper.find(LAST_NAME).setValue('Student')
  await wrapper.find(PASSWORD).setValue(password)
}

const isDisabled = (selector: string) =>
  wrapper.find(selector).attributes('disabled') !== undefined

const eventCalls = (event: string) =>
  vi
    .mocked(AnalyticsService.captureEvent)
    .mock.calls.filter(([name]) => name === event)

describe('StudentForm', () => {
  const originalServerRoot = config.serverRoot

  beforeEach(() => {
    // Vitest runs in a real browser where window.location.replace cannot be
    // spied on, so the Google redirect lands on this page plus a hash, which
    // doesn't reload
    config.serverRoot = `${location.origin}${location.pathname}${location.search}#`
    localStorage.clear()
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(undefined)
    vi.spyOn(AnalyticsService, 'captureGoogleAnalyticsEvent').mockReturnValue(
      undefined
    )
    vi.spyOn(LoggerService, 'noticeError').mockReturnValue(undefined)
    vi.spyOn(NetworkService, 'getStudentPartner').mockImplementation(
      async (key) => ({
        studentPartner: {
          ...(PARTNERS.find((p) => p.key === key) ?? { ...PARTNER, key }),
          isManuallyApproved: false,
        },
      })
    )
    vi.spyOn(NetworkService, 'checkIpAddress').mockResolvedValue(undefined)
    vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
      isEligible: true,
    })
    vi.spyOn(NetworkService, 'searchSchool').mockResolvedValue({
      results: [{ ...SCHOOL }],
    })
    vi.spyOn(NetworkService, 'saveBigFutureEmailForStudy').mockResolvedValue(
      undefined
    )
    vi.spyOn(NetworkService, 'registerStudent').mockResolvedValue({
      user: { id: 'user-1' } as NewUserPublic,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    config.serverRoot = originalServerRoot
    wrapper.unmount()
    window.location.hash = ''
  })

  describe('eligibility form', () => {
    it('flags a short zip code once the field is blurred', async () => {
      await mountForm()
      await wrapper.find(ZIP).setValue('12')
      expect(wrapper.findAll(ERROR_CAPTION)).toHaveLength(0)

      await wrapper.find(ZIP).trigger('blur')

      expect(wrapper.findAll(ERROR_CAPTION)).toHaveLength(1)
    })

    it.each([
      ['no grade', { grade: false }],
      ['no school', { school: false }],
      ['no zip code', { zip: '' }],
      ['a short zip code', { zip: '1234' }],
      ['no email', { email: '' }],
      ['an invalid email', { email: 'not-an-email' }],
    ])('keeps Continue disabled with %s', async (_name, fields) => {
      await mountForm()
      await fillEligibility(fields)

      expect(isDisabled(SUBMIT)).toBe(true)
    })

    it('enables Continue once every field is valid', async () => {
      await mountForm()
      await fillEligibility()

      expect(isDisabled(SUBMIT)).toBe(false)
    })

    it.each([
      [
        'the student first name',
        { parentLastName: 'Student', parentEmail: 'parent@example.com' },
      ],
      [
        'the student last name',
        { parentFirstName: 'Test', parentEmail: 'parent@example.com' },
      ],
      [
        'the parent email',
        { parentFirstName: 'Test', parentLastName: 'Student' },
      ],
    ])('requires %s on the parent flow', async (_name, parentFields) => {
      await mountForm({ query: { parent: 'true' } })
      await fillEligibility(parentFields)

      expect(isDisabled(SUBMIT)).toBe(true)
    })

    it('lists the missing school when submitted without one', async () => {
      await mountForm()
      await fillEligibility({ school: false })
      await submitEligibility()

      expect(wrapper.find(ERRORS).exists()).toBe(true)
      expect(NetworkService.checkStudentEligibility).not.toHaveBeenCalled()
    })
  })

  describe('school search', () => {
    it('does not search below 3 characters', async () => {
      await mountForm()
      await typeSchool('Ce')

      expect(NetworkService.searchSchool).not.toHaveBeenCalled()
    })

    it('lists the matches followed by the cannot-find option', async () => {
      await mountForm()
      await typeSchool('Cen')

      expect(NetworkService.searchSchool).toHaveBeenCalledWith({ query: 'Cen' })
      expect(wrapper.findAll(SCHOOL_RESULT)).toHaveLength(2)
    })

    it('captures the first search once across repeated searches', async () => {
      await mountForm()
      await typeSchool('Cen')
      await typeSchool('Cent')

      expect(NetworkService.searchSchool).toHaveBeenCalledTimes(2)
      expect(eventCalls(EVENTS.STUDENT_SEARCHED_SCHOOL)).toHaveLength(1)
    })
  })

  describe('entry analytics', () => {
    async function typeTwiceAndClear(selector: string) {
      const input = wrapper.find(selector)
      await input.setValue('a')
      await input.setValue('')
      await input.setValue('b')
    }

    it.each([
      ['email', EVENTS.STUDENT_ENTERED_EMAIL, EMAIL],
      ['zip code', EVENTS.STUDENT_ENTERED_ZIP_CODE, ZIP],
    ])('captures the first %s entry once', async (_name, event, selector) => {
      await mountForm()
      await typeTwiceAndClear(selector)

      expect(eventCalls(event)).toHaveLength(1)
    })

    it.each([
      ['first name', EVENTS.STUDENT_ENTERED_FIRST_NAME, FIRST_NAME],
      ['last name', EVENTS.STUDENT_ENTERED_LAST_NAME, LAST_NAME],
      ['password', EVENTS.STUDENT_ENTERED_PASSWORD, PASSWORD],
    ])(
      'captures the first account %s entry once',
      async (_name, event, selector) => {
        await reachAccountStep()
        await typeTwiceAndClear(selector)

        expect(eventCalls(event)).toHaveLength(1)
      }
    )
  })

  describe('eligibility check', () => {
    it('sends the form values and moves on when eligible', async () => {
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(NetworkService.checkStudentEligibility).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'student@example.com',
          gradeLevel: '9th',
          schoolId: 'school-1',
          zipCode: '12345',
        })
      )
      expect(
        wrapper.find('[data-testid="eligible-continue-btn"]').exists()
      ).toBe(true)
      expect(router.currentRoute.value.path).toBe('/sign-up/student/eligible')
    })

    it('creates the account and confirms it on the parent flow', async () => {
      await mountForm({
        query: { parent: 'true' },
        partner: PARTNER,
      })
      await fillEligibility({
        parentFirstName: 'Test',
        parentLastName: 'Student',
        parentEmail: 'parent@example.com',
      })
      await submitEligibility()

      expect(NetworkService.registerStudent).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'student@example.com',
          firstName: 'Test',
          lastName: 'Student',
          parentGuardianEmail: 'parent@example.com',
          schoolId: 'school-1',
          studentPartnerOrgKey: 'stu-partner',
        })
      )
      const confirmation = wrapper.find(
        '[data-testid="pg-confirmation-message"]'
      )
      expect(confirmation.text()).toContain('Test')
      expect(confirmation.text()).toContain('student@example.com')
    })

    it.each(REGISTRATION_REJECTIONS)(
      'shows the error when the parent flow registration is rejected: %s',
      async (_label, rejection, shown, logged) => {
        vi.spyOn(NetworkService, 'registerStudent').mockRejectedValue(
          rejection()
        )
        await mountForm({ query: { parent: 'true' }, partner: PARTNER })
        await fillEligibility({
          parentFirstName: 'Test',
          parentLastName: 'Student',
          parentEmail: 'parent@example.com',
        })
        await submitEligibility()

        expect(wrapper.find(ERRORS).text()).toContain(shown)
        expect(LoggerService.noticeError).toHaveBeenCalledTimes(logged)
      }
    )

    it('creates no account when the parent flow is ineligible', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: false,
      })
      await mountForm({ query: { parent: 'true' }, partner: PARTNER })
      await fillEligibility({
        parentFirstName: 'Test',
        parentLastName: 'Student',
        parentEmail: 'parent@example.com',
      })
      await submitEligibility()

      expect(NetworkService.registerStudent).not.toHaveBeenCalled()
      expect(wrapper.find('[data-testid="ineligible-title"]').exists()).toBe(
        true
      )
    })

    it('shows the ineligible step', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: false,
      })
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(wrapper.find('[data-testid="ineligible-title"]').exists()).toBe(
        true
      )
      expect(
        wrapper.find('[data-testid="eligibility-appeal-message"]').exists()
      ).toBe(true)
      expect(
        wrapper.find('[data-testid="ineligible-continue-btn"]').exists()
      ).toBe(true)
      expect(router.currentRoute.value.path).toBe('/sign-up/student/ineligible')
    })

    it('remembers an ineligible student for later visits', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: false,
      })
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(localStorage.getItem(INELIGIBLE_LOCAL_STORAGE_KEY)).not.toBeNull()
    })

    it.each([
      ['eligible', { isEligible: true }, EVENTS.ELIGIBILITY_ELIGIBLE],
      ['ineligible', { isEligible: false }, EVENTS.ELIGIBILITY_INELIGIBLE],
    ])('counts an %s result once', async (_name, result, event) => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue(
        result
      )
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(eventCalls(event)).toHaveLength(1)
    })

    it('offers college students resources instead of an appeal', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: false,
        isCollegeStudent: true,
      })
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(wrapper.find('[data-testid="ineligible-title"]').exists()).toBe(
        true
      )
      expect(
        wrapper.find('[data-testid="eligibility-appeal-message"]').exists()
      ).toBe(false)
      expect(
        wrapper.find('[data-testid="ineligible-continue-btn"]').exists()
      ).toBe(false)
    })

    it('sends an existing user to log in with their email', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: true,
        isExistingUser: true,
      })
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(router.currentRoute.value.path).toBe('/login')
      expect(router.currentRoute.value.query.email).toBe('student@example.com')
    })

    it('skips the check for a student already marked ineligible', async () => {
      localStorage.setItem(INELIGIBLE_LOCAL_STORAGE_KEY, 'true')
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(NetworkService.checkStudentEligibility).not.toHaveBeenCalled()
      expect(wrapper.find('[data-testid="ineligible-title"]').exists()).toBe(
        true
      )
    })

    it('shows the error when the check fails', async () => {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockRejectedValue(
        new Error('Service down')
      )
      await mountForm()
      await fillEligibility()
      await submitEligibility()

      expect(wrapper.find(ERRORS).text()).toContain('Service down')
    })

    it('shows the international page when the IP check fails on Continue', async () => {
      await mountForm()
      await fillEligibility()
      await submitEligibility()
      vi.spyOn(NetworkService, 'checkIpAddress').mockRejectedValue(
        new Error('blocked')
      )
      await wrapper
        .find('[data-testid="eligible-continue-btn"]')
        .trigger('click')
      await flushPromises()

      expect(wrapper.find('[data-testid="international-step"]').exists()).toBe(
        true
      )
      expect(router.currentRoute.value.path).toBe(
        '/sign-up/student/international'
      )
    })
  })

  describe('account step', () => {
    it.each([
      ['no uppercase letter', 'abcdef12'],
      ['no lowercase letter', 'ABCDEF12'],
      ['no digit', 'Abcdefgh'],
      ['fewer than 8 characters', 'Abcde12'],
    ])('keeps Create my account disabled with %s', async (_name, password) => {
      await reachAccountStep()
      await fillAccount(password)

      expect(isDisabled(CREATE_ACCOUNT)).toBe(true)
    })

    it('registers the student and goes to verification', async () => {
      await reachAccountStep()
      await fillAccount()
      await wrapper.find(ACCOUNT_FORM).trigger('submit')
      await flushPromises()

      expect(NetworkService.registerStudent).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'student@example.com',
          firstName: 'Test',
          lastName: 'Student',
          password: 'Abcdef12',
          gradeLevel: '9th',
          schoolId: 'school-1',
          zipCode: '12345',
        })
      )
      expect(router.currentRoute.value.path).toBe('/verify')
    })

    it.each(REGISTRATION_REJECTIONS)(
      'shows the error for a registration rejection (%s) and logs it only when unexpected',
      async (_label, rejection, shown, logged) => {
        vi.spyOn(NetworkService, 'registerStudent').mockRejectedValue(
          rejection()
        )
        await reachAccountStep()
        await fillAccount()
        await wrapper.find(ACCOUNT_FORM).trigger('submit')
        await flushPromises()

        expect(wrapper.find(ERRORS).text()).toContain(shown)
        expect(router.currentRoute.value.path).not.toBe('/verify')
        expect(isDisabled(CREATE_ACCOUNT)).toBe(false)
        expect(LoggerService.noticeError).toHaveBeenCalledTimes(logged)
      }
    )

    it('sends the student to the link page when the email belongs to an account an SSO sign-in is waiting on', async () => {
      vi.spyOn(NetworkService, 'registerStudent').mockRejectedValue(
        networkErrorFromServer(409, {
          err: 'You already have an UPchieve account with this email. Sign in to connect it to Clever.',
          linkProvider: 'clever',
        })
      )
      await reachAccountStep()
      await fillAccount()
      await wrapper.find(ACCOUNT_FORM).trigger('submit')
      await flushPromises()

      expect(router.currentRoute.value.fullPath).toBe(
        '/login?linkProvider=clever'
      )
    })

    it('captures the invalid-password event when the server rejects the password', async () => {
      vi.spyOn(NetworkService, 'registerStudent').mockRejectedValue(
        networkErrorFromServer(422, { err: 'Password must contain a number' })
      )
      await reachAccountStep()
      await fillAccount()
      await wrapper.find(ACCOUNT_FORM).trigger('submit')
      await flushPromises()

      expect(eventCalls(EVENTS.STUDENT_ENTERED_INVALID_PASSWORD)).toHaveLength(
        1
      )
    })

    it('redirects to Google sign-up with the eligibility answers', async () => {
      await reachAccountStep()
      await wrapper.find('[data-testid="google-signup-btn"]').trigger('click')

      const params = new URLSearchParams(window.location.hash.split('?')[1])
      expect(window.location.hash).toContain('/auth/sso?')
      expect(Object.fromEntries(params)).toMatchObject({
        provider: 'google',
        isLogin: 'false',
        gradeLevel: '9th',
        schoolId: 'school-1',
        zipCode: '12345',
      })
      expect(localStorage.getItem('isSSOSignUpRedirect')).toBe('true')
    })
  })

  describe('BigFuture', () => {
    const bigFuture = { query: { partner: 'bigfuture' } }

    function enableEmailFirstFlow() {
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.BIG_FUTURE_EMAIL_ELIGIBILITY_FLOW
      ] = true
    }

    it('starts with only the email when the email-first flow is on', async () => {
      enableEmailFirstFlow()
      await mountForm(bigFuture)

      expect(wrapper.find(EMAIL).exists()).toBe(true)
      expect(wrapper.find(GRADE).exists()).toBe(false)
      expect(
        eventCalls(EVENTS.BIG_FUTURE_STUDENT_SAW_EMAIL_ONLY_FLOW)
      ).toHaveLength(1)
    })

    it('saves a valid typed email without leaving the email form', async () => {
      enableEmailFirstFlow()
      await mountForm(bigFuture)
      await wrapper.find(EMAIL).setValue('student@example.com')
      await flushPromises()

      expect(NetworkService.saveBigFutureEmailForStudy).toHaveBeenCalledWith(
        'student@example.com'
      )
      expect(wrapper.find(GRADE).exists()).toBe(false)
    })

    it('moves to grade and school after the email is submitted', async () => {
      enableEmailFirstFlow()
      await mountForm(bigFuture)
      await wrapper.find(EMAIL).setValue('student@example.com')
      await wrapper.find(BIG_FUTURE_EMAIL_FORM).trigger('submit')
      await flushPromises()

      expect(wrapper.find(GRADE).exists()).toBe(true)
      expect(wrapper.find(EMAIL).exists()).toBe(false)
    })

    it('stays on the email form and shows the error when saving fails', async () => {
      enableEmailFirstFlow()
      vi.spyOn(NetworkService, 'saveBigFutureEmailForStudy').mockRejectedValue(
        networkErrorFromServer(500, { err: 'Save failed' })
      )
      await mountForm(bigFuture)
      await wrapper.find(EMAIL).setValue('student@example.com')
      await wrapper.find(BIG_FUTURE_EMAIL_FORM).trigger('submit')
      await flushPromises()

      expect(wrapper.find(ERRORS).exists()).toBe(true)
      expect(wrapper.find(GRADE).exists()).toBe(false)
    })

    async function reachZipFallback() {
      vi.spyOn(NetworkService, 'checkStudentEligibility').mockResolvedValue({
        isEligible: false,
      })
      await mountForm(bigFuture)
      await fillEligibility({ zip: '', email: '' })
      await submitEligibility()
    }

    it('falls back to the zip code after an ineligible school', async () => {
      await reachZipFallback()

      expect(wrapper.find(GRADE).exists()).toBe(false)
      expect(wrapper.find(ZIP).exists()).toBe(true)
      expect(
        eventCalls(
          EVENTS.BIG_FUTURE_STUDENT_SHOWN_ZIP_CODE_ELIGIBILITY_FALL_BACK
        )
      ).toHaveLength(1)
    })

    it('checks again with the zip code', async () => {
      await reachZipFallback()
      await wrapper.find(ZIP).setValue('12345')
      await submitEligibility()

      expect(NetworkService.checkStudentEligibility).toHaveBeenLastCalledWith(
        expect.objectContaining({ schoolId: 'school-1', zipCode: '12345' })
      )
      expect(wrapper.find('[data-testid="ineligible-title"]').exists()).toBe(
        true
      )
    })
  })

  describe('on mount', () => {
    it('names the partner in the header', async () => {
      await mountForm({
        partner: PARTNER,
      })

      expect(
        wrapper.find('[data-testid="eligibility-title"]').text()
      ).toContain('StuPartner')
    })

    it('shows the code.org copy for the code.org partner', async () => {
      await mountForm({
        partner: CODE_ORG,
      })

      expect(
        wrapper.find('[data-testid="code-dot-org-custom-copy"]').exists()
      ).toBe(true)
    })

    it.each([
      ['with the parent flag', { parent: 'true' }, true],
      ['without it', {}, false],
    ])('asks for the student names %s', async (_name, query, shown) => {
      await mountForm({ query })

      expect(wrapper.find(PARENT_FIRST_NAME).exists()).toBe(shown)
      expect(wrapper.find(PARENT_LAST_NAME).exists()).toBe(shown)
      expect(wrapper.find(PARENT_EMAIL).exists()).toBe(shown)
    })

    it('swaps the header for the College Confidential pitch', async () => {
      await mountForm({ query: { utm_source: 'collegeconfidential' } })

      expect(
        wrapper.find('[data-testid="college-confidential-pitch"]').exists()
      ).toBe(true)
      expect(wrapper.find('[data-testid="eligibility-title"]').exists()).toBe(
        false
      )
    })

    it('shows the international page when the IP check fails', async () => {
      vi.spyOn(NetworkService, 'checkIpAddress').mockRejectedValue(
        new Error('blocked')
      )
      await mountForm()

      expect(wrapper.find('[data-testid="international-step"]').exists()).toBe(
        true
      )
    })

    it('resumes at the account step with the error after a failed Google sign-up', async () => {
      await mountForm({
        path: '/sign-up/student/account',
        query: {
          provider: 'google',
          error: 'Google failed',
          email: 'student@example.com',
          gradeLevel: '9th',
          schoolId: 'school-1',
          zipCode: '12345',
        },
      })

      expect(wrapper.find(CREATE_ACCOUNT).exists()).toBe(true)
      expect(wrapper.find(ERRORS).text()).toContain('Google failed')
      expect(
        (
          wrapper.find('[data-testid="account-email-input"]')
            .element as HTMLInputElement
        ).value
      ).toBe('student@example.com')
    })
  })

  describe('Clever redirect', () => {
    it('registers a Clever student from their email alone', async () => {
      await mountForm({
        path: '/sign-up/student/account',
        query: { isCleverStudentEmailRedirect: 'true' },
      })
      await wrapper
        .find('[data-testid="clever-email-input"]')
        .setValue('clever@example.com')
      await wrapper.find('[data-testid="clever-continue-btn"]').trigger('click')
      await flushPromises()

      expect(NetworkService.registerStudent).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'clever@example.com' })
      )
      expect(router.currentRoute.value.path).toBe('/verify')
    })
  })
})
