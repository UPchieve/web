import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

import router from '@/router'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import { dayjs } from '@/utils/time-utils'
import TrainingView from '@/views/TrainingView.vue'

vi.mock('exponential-backoff', () => ({
  backOff: (request: () => unknown) => request(),
}))

const TRAINING = {
  subjectTypes: [{ key: 'math', displayName: 'Math' }],
  math: {
    certifications: [
      { key: 'algebraOne', displayName: 'Algebra 1', active: true },
    ],
    additionalSubjects: [],
    computedSubjects: [],
  },
}

const CERTIFIED_VOLUNTEER = {
  userType: 'volunteer',
  firstName: 'Ryland',
  lastName: 'Grace',
  hasCompletedVolunteerTraining: true,
  certifications: {
    algebraOne: { passed: true },
  },
}

function getWrapper(user = CERTIFIED_VOLUNTEER) {
  useUserStore().setUser({ ...user })
  return mount(TrainingView, {
    global: {
      // Production Vue logs a render error and renders nothing in its place
      config: { errorHandler: () => {} },
      plugins: [router],
      stubs: {
        TrainingDropDown: true,
        SubjectCertsDropDown: true,
        AdditionalSubjectsDropDown: true,
      },
    },
  })
}

describe('TrainingView subjects', () => {
  beforeEach(() => {
    NetworkService.getTrainingCourse = vi.fn().mockResolvedValue({ data: {} })
    NetworkService.getVolunteerFirstSessionDate = vi
      .fn()
      .mockResolvedValue({ data: { firstSessionDate: null } })
  })

  test('shows the loader until the training subjects arrive, then the selected subject', async () => {
    const deferred: { resolve?: (value: unknown) => void } = {}
    NetworkService.getTrainingSubjects = vi
      .fn()
      .mockImplementation(
        () => new Promise((resolve) => (deferred.resolve = resolve))
      )

    const wrapper = getWrapper()
    await flushPromises()
    expect(wrapper.find('.loader--center').exists()).toBe(true)

    if (!deferred.resolve) throw new Error('getTrainingSubjects was not called')
    deferred.resolve({ data: { training: TRAINING } })
    await flushPromises()

    expect(wrapper.find('.loader--center').exists()).toBe(false)
    expect(wrapper.find('.is-selected').text()).toBe('Math')
    expect(
      wrapper.find('[data-testid="subject-certifications"]').exists()
    ).toBe(true)
  })

  test('shows the loading error when the training subjects fail to load', async () => {
    NetworkService.getTrainingSubjects = vi
      .fn()
      .mockRejectedValue(new Error('Request failed'))

    const wrapper = getWrapper()
    await flushPromises()

    expect(wrapper.find('.error').text()).toContain(
      'We had trouble loading the training material'
    )
  })
})

describe('TrainingView certificate', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  beforeEach(() => {
    NetworkService.getTrainingSubjects = vi
      .fn()
      .mockResolvedValue({ data: { training: TRAINING } })

    NetworkService.getTrainingCourse = vi.fn().mockResolvedValue({ data: {} })
  })

  test('does not show the download button when there is no first session date', async () => {
    NetworkService.getVolunteerFirstSessionDate = vi
      .fn()
      .mockResolvedValue({ data: { firstSessionDate: null } })

    const wrapper = getWrapper()
    await flushPromises()

    expect(
      wrapper.find('[data-testid="download-certificate-button"]').exists()
    ).toBe(false)
    expect(wrapper.find('[data-testid="certificate-enabled"]').exists()).toBe(
      false
    )
  })

  test('does show the download button when there is a first session date', async () => {
    NetworkService.getVolunteerFirstSessionDate = vi
      .fn()
      .mockResolvedValue({ data: { firstSessionDate: dayjs().toDate() } })

    const wrapper = getWrapper()
    await flushPromises()

    expect(
      wrapper.find('[data-testid="download-certificate-button"]').exists()
    ).toBe(true)
    expect(wrapper.find('[data-testid="certificate-enabled"]').exists()).toBe(
      true
    )
  })

  test('puts the volunteer name and first session date on the certificate', async () => {
    const firstSessionDate = '2026-01-21T10:30:00.000Z'
    NetworkService.getVolunteerFirstSessionDate = vi
      .fn()
      .mockResolvedValue({ data: { firstSessionDate } })

    const wrapper = getWrapper()
    await flushPromises()

    const fillText = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
      fillText,
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('')
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.stubGlobal(
      'Image',
      class {
        onload?: () => void
        set src(_value: string) {
          setTimeout(() => this.onload?.(), 0)
        }
      }
    )

    await wrapper
      .find('[data-testid="download-certificate-button"]')
      .trigger('click')
    await vi.waitFor(() => expect(fillText).toHaveBeenCalledTimes(2))

    expect(fillText.mock.calls.map(([text]) => text)).toEqual([
      `${CERTIFIED_VOLUNTEER.firstName} ${CERTIFIED_VOLUNTEER.lastName}`,
      dayjs(firstSessionDate).format('MM/DD/YYYY'),
    ])
  })
})
