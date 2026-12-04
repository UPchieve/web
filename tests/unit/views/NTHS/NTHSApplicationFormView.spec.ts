import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useNthsStore } from '@/stores/nths'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import NTHSApplicationFormView from '@/views/NTHS/NTHSApplicationFormView.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import FormInput from '@/components/FormInput.vue'
import FormSchoolSearch from '@/components/FormSchoolSearch.vue'
import { EVENTS, US_COUNTRY } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import {
  NTHS_APPLICATION_QUESTIONS,
  NTHS_HEARD_ABOUT_OPTIONS,
} from '@/services/NTHSApplicationService'
import {
  getNTHSApplicationDraft,
  setNTHSApplicationDraft,
} from '@/services/BrowserStorageService'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

vi.mock('@/services/LoggerService', () => ({
  default: { noticeError: vi.fn() },
}))

// The app router's guards start background auth checks that blank the user
// store in whichever test is running when they settle.
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
})

// Mounts the view and fills step two, since submit refuses to run while any
// required answer is missing.
async function mountAtQuestions(heardAbout?: string) {
  const wrapper = mount(NTHSApplicationFormView, {
    global: { plugins: [router] },
  })
  await wrapper.vm.$nextTick()
  const vm = wrapper.vm as any
  if (heardAbout) {
    await pickHeardAbout(wrapper, heardAbout)
  }
  for (const question of NTHS_APPLICATION_QUESTIONS) {
    vm.responses[question.key] =
      question.type === 'longText' || question.type === 'shortText'
        ? 'An answer'
        : true
  }
  vm.gradeLevel = '10th grade'
  vm.step = 'questions'
  await flushPromises()
  return vm
}

const USER_ID = 'coach-1'

function heardAboutSelect(wrapper: ReturnType<typeof mount>) {
  return wrapper
    .findAllComponents(FormSelect)
    .find((select) => select.props('name') === 'heard-about')!
}

async function pickHeardAbout(
  wrapper: ReturnType<typeof mount>,
  option: string
) {
  heardAboutSelect(wrapper).vm.$emit('update:modelValue', option)
  await flushPromises()
}

async function clickButton(vm: any, testId: string) {
  vm.$el.querySelector(`[data-testid="${testId}"]`).click()
  await flushPromises()
}

describe('NTHSApplicationFormView submit', () => {
  beforeEach(() => {
    vi.mocked(LoggerService.noticeError).mockClear()
    useNthsStore().setNTHSCandidateApplicationStatus(undefined)
    useUserStore().setUser({ id: USER_ID })
    localStorage.clear()
  })

  it('restores a saved draft onto step one', async () => {
    const question = NTHS_APPLICATION_QUESTIONS.find(
      (q) => q.type !== 'attestation'
    )!
    setNTHSApplicationDraft(USER_ID, {
      schoolId: null,
      schoolName: '',
      cannotFindSchool: true,
      unlistedSchool: {
        name: 'Riverside High',
        city: 'Riverside',
        country: 'United States of America',
        state: 'CA',
        region: '',
        website: '',
      },
      gradeLevel: '11th grade',
      heardAbout: '',
      responses: { [question.key]: 'To help my peers' },
    })

    const wrapper = mount(NTHSApplicationFormView, {
      global: { plugins: [router] },
    })
    await flushPromises()
    const vm = wrapper.vm as any

    expect(vm.step).toBe('school')
    expect(vm.school.cannotFindSchool).toBe(true)
    expect(vm.school.city).toBe('Riverside')
    expect(vm.gradeLevel).toBe('11th grade')
    expect(vm.responses[question.key]).toBe('To help my peers')
  })

  it('restores a saved how-they-heard answer into the select', async () => {
    setNTHSApplicationDraft(USER_ID, {
      schoolId: null,
      schoolName: '',
      cannotFindSchool: false,
      unlistedSchool: {
        name: '',
        city: '',
        country: '',
        state: '',
        region: '',
        website: '',
      },
      gradeLevel: '',
      heardAbout: NTHS_HEARD_ABOUT_OPTIONS[2],
      responses: {},
    })

    const wrapper = mount(NTHSApplicationFormView, {
      global: { plugins: [router] },
    })
    await flushPromises()

    expect(heardAboutSelect(wrapper).props('modelValue')).toBe(
      NTHS_HEARD_ABOUT_OPTIONS[2]
    )
  })

  it('does not re-save a draft once another tab reports the coach applied', async () => {
    const vm = await mountAtQuestions()
    const [firstKey] = Object.keys(vm.responses)
    useNthsStore().setNTHSCandidateApplicationStatus('applied')

    vm.responses[firstKey] = 'Changed after applying'
    await flushPromises()

    expect(
      (getNTHSApplicationDraft(USER_ID) as any)?.responses[firstKey]
    ).not.toBe('Changed after applying')
  })

  it('keeps the applicant on the form when the API refuses the application', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockRejectedValue(
      networkErrorFromServer(403, { err: 'You are not currently eligible' })
    )
    vi.spyOn(AnalyticsService, 'captureEvent').mockImplementation(() => {})
    const replace = vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(vm.error).toEqual('You are not currently eligible')
    expect(replace).not.toHaveBeenCalled()
    expect(vm.isSubmitting).toBe(false)
    expect((getNTHSApplicationDraft(USER_ID) as any)?.responses).toEqual({
      ...vm.responses,
    })
  })

  it('reports a refused application as ineligible', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockRejectedValue(
      networkErrorFromServer(403, { err: 'You are not currently eligible' })
    )
    const captureEvent = vi
      .spyOn(AnalyticsService, 'captureEvent')
      .mockImplementation(() => {})
    vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(captureEvent).toHaveBeenCalledWith(
      EVENTS.NTHS_APPLICATION_SUBMIT_FAILED,
      { httpStatus: 403, errorClass: 'ineligible' }
    )
  })

  it('reports a network failure and shows the fallback text', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockRejectedValue(
      networkFailure()
    )
    const captureEvent = vi
      .spyOn(AnalyticsService, 'captureEvent')
      .mockImplementation(() => {})
    vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(vm.error).toEqual(
      'We could not submit your application. Please try again.'
    )
    expect(captureEvent).toHaveBeenCalledWith(
      EVENTS.NTHS_APPLICATION_SUBMIT_FAILED,
      { httpStatus: undefined, errorClass: 'network' }
    )
  })

  // A non-HTTP throw carries a JS internal as err.message, which an applicant
  // cannot act on.
  it('does not show a raw error message when the failure carries no API copy', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'data')")
    )
    vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(vm.error).toEqual(
      'We could not submit your application. Please try again.'
    )
  })

  // The application is already saved at this point. Reporting the refresh
  // failure as a submit failure would leave the applicant retrying a form the
  // API now answers with a 403, and a store still reading 'eligible to apply'
  // would have the pending page's guard send them straight back to /groups/apply.
  it('still moves to the pending page when the refresh after submitting fails', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockResolvedValue({
      application: {},
    } as never)
    const boom = new Error('network down')
    vi.spyOn(useNthsStore(), 'fetchNthsData').mockRejectedValue(boom)
    vi.spyOn(NetworkService, 'user').mockResolvedValue({
      user: { id: USER_ID },
    } as never)
    const replace = vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(vm.error).toEqual('')
    expect(useNthsStore().NTHSCandidateApplicationStatus).toEqual('applied')
    expect(replace).toHaveBeenCalledWith('/groups/application-pending')
    expect(LoggerService.noticeError).toHaveBeenCalledWith(
      boom,
      'Could not refresh NTHS data after applying'
    )
  })

  it('moves to the pending page on a clean submit', async () => {
    vi.spyOn(NetworkService, 'submitNTHSApplication').mockResolvedValue({
      application: {},
    } as never)
    vi.spyOn(useNthsStore(), 'fetchNthsData').mockResolvedValue([] as never)
    vi.spyOn(NetworkService, 'user').mockResolvedValue({
      user: { id: USER_ID, occupation: ['A high school student'] },
    } as never)
    const replace = vi.spyOn(router, 'replace').mockResolvedValue()

    const vm = await mountAtQuestions()
    await vm.submit()
    await flushPromises()

    expect(vm.error).toEqual('')
    expect(useUserStore().user).toEqual({
      id: USER_ID,
      occupation: ['A high school student'],
    })
    expect(replace).toHaveBeenCalledWith('/groups/application-pending')
    // Left set so the form stays locked until the redirect unmounts it.
    expect(vm.isSubmitting).toBe(true)
    expect(getNTHSApplicationDraft(USER_ID)).toBeUndefined()
  })

  it.each([
    ['10th grade', true],
    ['College', false],
    ['', false],
  ])(
    'enables Continue on step one with the grade %j: %s',
    async (grade, enabled) => {
      const wrapper = mount(NTHSApplicationFormView, {
        global: { plugins: [router] },
      })
      await flushPromises()
      const vm = wrapper.vm as any
      vm.school.schoolId = 'school-1'
      vm.gradeLevel = grade
      expect(vm.canLeaveSchoolStep).toBe(enabled)
    }
  )
})

describe('NTHSApplicationFormView step two exits', () => {
  beforeEach(() => {
    useNthsStore().setNTHSCandidateApplicationStatus(undefined)
    useUserStore().setUser({ id: USER_ID })
    localStorage.clear()
  })

  it('deletes the draft and lands on the intro when the applicant cancels', async () => {
    const replace = vi.spyOn(router, 'replace').mockResolvedValue()
    const vm = await mountAtQuestions()
    expect(getNTHSApplicationDraft(USER_ID)).toBeDefined()

    await clickButton(vm, 'nths-cancel')

    expect(getNTHSApplicationDraft(USER_ID)).toBeUndefined()
    expect(replace).toHaveBeenCalledWith('/groups/apply')
  })

  it('keeps the draft and every answer when the applicant goes back', async () => {
    const vm = await mountAtQuestions()
    const [firstKey] = Object.keys(vm.responses)

    await clickButton(vm, 'nths-back')

    expect(vm.step).toBe('school')
    expect(vm.responses[firstKey]).toBe('An answer')
    expect((getNTHSApplicationDraft(USER_ID) as any).responses[firstKey]).toBe(
      'An answer'
    )
  })

  it('sends how they heard with the application', async () => {
    const submitSpy = vi
      .spyOn(NetworkService, 'submitNTHSApplication')
      .mockRejectedValue({})
    const vm = await mountAtQuestions('Discord')

    await vm.submit()

    expect(submitSpy.mock.calls[0][0].responses.howDidYouHear).toBe('Discord')
  })
})

describe('NTHSApplicationFormView unlisted school', () => {
  beforeEach(() => {
    useNthsStore().setNTHSCandidateApplicationStatus(undefined)
    localStorage.clear()
  })

  async function mountForm(country?: string) {
    useUserStore().setUser({ id: USER_ID, country })
    const wrapper = mount(NTHSApplicationFormView, {
      global: { plugins: [router] },
    })
    await flushPromises()
    const vm = wrapper.vm as any
    vm.school.cannotFindSchool = true
    vm.gradeLevel = '10th grade'
    return vm
  }

  it.each([
    ['Canada', 'Canada'],
    [undefined, US_COUNTRY],
  ])(
    'starts the country on profile country %s as %s',
    async (country, expected) => {
      const vm = await mountForm(country)
      expect(vm.school.country).toBe(expected)
    }
  )

  it.each([
    ['Canada', US_COUNTRY, 'Canada'],
    [undefined, 'Canada', 'Canada'],
  ])(
    'restores a draft with country %s onto profile country %s as %s',
    async (draftCountry, profileCountry, expected) => {
      useUserStore().setUser({ id: USER_ID, country: profileCountry })
      setNTHSApplicationDraft(USER_ID, {
        schoolId: null,
        schoolName: '',
        cannotFindSchool: true,
        unlistedSchool: {
          name: 'Riverside High',
          city: 'Riverside',
          country: draftCountry,
          state: '',
          region: '',
          website: '',
        } as never,
        gradeLevel: '',
        heardAbout: '',
        responses: {},
      })

      const wrapper = mount(NTHSApplicationFormView, {
        global: { plugins: [router] },
      })
      await flushPromises()
      const vm = wrapper.vm as any

      expect(vm.school.country).toBe(expected)
    }
  )

  it.each([
    [US_COUNTRY, { state: '' }, false],
    [US_COUNTRY, { state: 'CA' }, true],
    ['Canada', { state: '', region: '' }, true],
    ['Canada', { country: '' }, false],
  ])(
    'lets a school in %s with %o leave step one: %s',
    async (country, overrides, canLeave) => {
      const vm = await mountForm(country)
      Object.assign(vm.school, {
        name: 'Riverside High',
        city: 'Riverside',
        region: '',
        ...overrides,
      })
      expect(vm.canLeaveSchoolStep).toBe(canLeave)
    }
  )

  it.each([
    [
      US_COUNTRY,
      { state: 'CA', region: 'Ontario' },
      { country: US_COUNTRY, state: 'CA' },
    ],
    [
      'Canada',
      { state: 'CA', region: ' Ontario ' },
      { country: 'Canada', region: 'Ontario' },
    ],
    ['Canada', { state: '', region: '  ' }, { country: 'Canada' }],
  ])(
    'sends a school in %s with %o as %o',
    async (country, fields, expected) => {
      const submitSpy = vi
        .spyOn(NetworkService, 'submitNTHSApplication')
        .mockRejectedValue({})
      useUserStore().setUser({ id: USER_ID, country })
      const vm = await mountAtQuestions()
      Object.assign(vm.school, {
        schoolId: null,
        cannotFindSchool: true,
        name: 'Riverside High',
        city: 'Riverside',
        ...fields,
      })

      await vm.submit()

      expect(submitSpy.mock.calls[0][0].unlistedSchool).toEqual({
        name: 'Riverside High',
        city: 'Riverside',
        ...expected,
      })
    }
  )

  it('keeps the country and region in the saved draft', async () => {
    const vm = await mountForm(US_COUNTRY)
    Object.assign(vm.school, { country: 'Canada', region: 'Ontario' })
    await flushPromises()

    const saved = getNTHSApplicationDraft(USER_ID) as any
    expect(saved.unlistedSchool).toMatchObject({
      country: 'Canada',
      region: 'Ontario',
    })
  })
})

describe('NTHSApplicationFormView school with a chapter', () => {
  beforeEach(() => {
    useNthsStore().setNTHSCandidateApplicationStatus(undefined)
    useUserStore().setUser({ id: USER_ID })
    localStorage.clear()
  })

  const SCHOOL_STEP_FORM = '[data-testid="nths-school-step"]'
  const SCHOOL_HAS_CHAPTER = '[data-testid="nths-school-has-chapter"]'
  const SUPPORT_EMAIL = '[data-testid="nths-support-email"]'
  const STEP_TWO_QUESTION = `[data-testid="nths-question-${NTHS_APPLICATION_QUESTIONS[0].key}"]`

  function eligibility(reasons: string[]) {
    return vi
      .spyOn(NetworkService, 'getNTHSApplicationEligibility')
      .mockResolvedValue({
        eligible: reasons.length === 0,
        reasons,
      } as never)
  }

  function fieldNamed(
    wrapper: ReturnType<typeof mount>,
    component: typeof FormInput | typeof FormSelect,
    name: string
  ) {
    return wrapper
      .findAllComponents(component)
      .find((field) => field.props('name') === name)!
  }

  async function continueFromSchoolStep(schoolId: string | null) {
    const wrapper = mount(NTHSApplicationFormView, {
      global: { plugins: [router] },
    })
    await flushPromises()
    if (schoolId) {
      wrapper
        .findComponent(FormSchoolSearch)
        .vm.$emit('update:modelValue', schoolId)
    } else {
      wrapper
        .findComponent(FormSchoolSearch)
        .vm.$emit('update:cannotFindSchool', true)
      await flushPromises()
      fieldNamed(wrapper, FormInput, 'school-name').vm.$emit(
        'update:modelValue',
        'Riverside High'
      )
      fieldNamed(wrapper, FormInput, 'school-city').vm.$emit(
        'update:modelValue',
        'Riverside'
      )
      fieldNamed(wrapper, FormSelect, 'school-state').vm.$emit(
        'update:modelValue',
        'CA'
      )
    }
    fieldNamed(wrapper, FormSelect, 'grade level').vm.$emit(
      'update:modelValue',
      '10th grade'
    )
    await flushPromises()
    await wrapper.find(SCHOOL_STEP_FORM).trigger('submit')
    await flushPromises()
    return wrapper
  }

  it('shows the chapter page instead of step two', async () => {
    const check = eligibility(['schoolHasChapter'])
    const wrapper = await continueFromSchoolStep('school-1')
    const push = vi.spyOn(router, 'push').mockResolvedValue()

    expect(check).toHaveBeenCalledWith('school-1')
    expect(wrapper.find(SCHOOL_HAS_CHAPTER).exists()).toBe(true)
    expect(wrapper.find(SUPPORT_EMAIL).text()).toBe('support@upchieve.org')
    expect(wrapper.find(STEP_TWO_QUESTION).exists()).toBe(false)

    await wrapper.find('[data-testid="nths-go-to-dashboard"]').trigger('click')
    expect(push).toHaveBeenCalledWith('/dashboard')
    expect(getNTHSApplicationDraft(USER_ID)).toBeDefined()
  })

  it('goes to step two when the school has no chapter', async () => {
    eligibility([])
    const wrapper = await continueFromSchoolStep('school-1')
    expect(wrapper.find(SCHOOL_HAS_CHAPTER).exists()).toBe(false)
    expect(wrapper.find(STEP_TWO_QUESTION).exists()).toBe(true)
  })

  it('never checks a hand-entered school', async () => {
    const check = eligibility(['schoolHasChapter'])
    const wrapper = await continueFromSchoolStep(null)
    expect(check).not.toHaveBeenCalled()
    expect(wrapper.find(STEP_TWO_QUESTION).exists()).toBe(true)
  })

  it('keeps the coach on step one when the check fails, and lets them retry', async () => {
    const check = vi
      .spyOn(NetworkService, 'getNTHSApplicationEligibility')
      .mockRejectedValueOnce(networkFailure())
    const wrapper = await continueFromSchoolStep('school-1')
    expect(wrapper.find(SCHOOL_HAS_CHAPTER).exists()).toBe(false)
    expect(wrapper.find(STEP_TWO_QUESTION).exists()).toBe(false)
    expect(wrapper.text()).toContain('We could not check your school')

    check.mockResolvedValueOnce({ eligible: true, reasons: [] } as never)
    await wrapper.find(SCHOOL_STEP_FORM).trigger('submit')
    await flushPromises()
    expect(wrapper.find(STEP_TWO_QUESTION).exists()).toBe(true)
  })
})
