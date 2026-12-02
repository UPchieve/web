import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ReferenceForm from '@/components/ReferenceForm.vue'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { useUserStore } from '@/stores/user'
import { EVENTS } from '@/consts'
import type { ReferencePublic } from '@/types/users'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

vi.mock('@/services/AnalyticsService')

const reference: ReferencePublic = {
  id: 'ref-1',
  firstName: 'Pat',
  lastName: 'Lee',
  createdAt: '2026-01-01T00:00:00.000Z',
  email: 'pat@example.com',
  affiliation: 'teacher',
  relationshipLength: '2 years',
  rejectionReason: 'none',
  additionalInfo: 'great',
  patient: 1,
  positiveRoleModel: 2,
  agreeableAndApproachable: 3,
  communicatesEffectively: 4,
  trustworthyWithChildren: 5,
}

beforeEach(() => {
  vi.restoreAllMocks()
  setActivePinia(createPinia())
  useUserStore().setUser({ id: 'user-1' })
  vi.spyOn(NetworkService, 'checkReference').mockResolvedValue(undefined)
})

async function mountForm(options: Parameters<typeof mount>[1] = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/reference/:referenceId', component: { template: '<div />' } },
    ],
  })
  await router.push('/reference/ref-1')
  return mount(ReferenceForm, {
    ...options,
    global: { plugins: [router] },
  })
}

async function mountAndFill() {
  const wrapper = await mountForm()
  await flushPromises()
  await wrapper.find('input[name="affiliation"]').setValue('teacher')
  await wrapper.find('input[name="relationship-length"]').setValue('2 years')
  await wrapper.find('[data-testid="rejection-reason"]').setValue('none')
  await wrapper.find('[data-testid="additional-info"]').setValue('great')
  const radioNames = new Set(
    wrapper
      .findAll('input[type="radio"][name^="multiple-radio"]')
      .map((radio) => radio.attributes('name'))
  )
  for (const name of radioNames) {
    await wrapper.find(`input[name="${name}"]`).setValue(true)
  }
  return wrapper
}

describe('ReferenceForm', () => {
  it('tells a removed reference they were removed', async () => {
    vi.spyOn(NetworkService, 'checkReference').mockRejectedValue(new Error())
    const wrapper = await mountForm()
    await flushPromises()

    expect(wrapper.text()).toContain("you've been removed as a reference")
    expect(NetworkService.checkReference).toHaveBeenCalledWith('ref-1')
  })

  it('shows a submitted reference read-only with the rating text', async () => {
    const wrapper = await mountForm({
      props: { isAdminReview: true, reference },
    })
    await flushPromises()

    expect(
      wrapper
        .find('[data-testid="reference-form-fieldset"]')
        .attributes('disabled')
    ).toBeDefined()
    expect(wrapper.find('[data-testid="reference-form-submit"]').exists()).toBe(
      false
    )
    expect(wrapper.text()).toContain('patient - Strongly Disagree')
    expect(wrapper.text()).toContain(
      'a positive role model - Somewhat Disagree'
    )
    expect(NetworkService.checkReference).not.toHaveBeenCalled()
  })

  it('keeps submit disabled until every question is answered', async () => {
    const wrapper = await mountForm()
    await flushPromises()
    expect(
      wrapper
        .find('[data-testid="reference-form-submit"]')
        .attributes('disabled')
    ).toBeDefined()

    const filled = await mountAndFill()
    expect(
      filled
        .find('[data-testid="reference-form-submit"]')
        .attributes('disabled')
    ).toBeUndefined()
  })

  it('submits the answers and records the event', async () => {
    const save = vi
      .spyOn(NetworkService, 'saveReferenceForm')
      .mockResolvedValue(undefined)
    const wrapper = await mountAndFill()

    await wrapper.find('[data-testid="reference-form-submit"]').trigger('click')
    await flushPromises()

    expect(save).toHaveBeenCalledWith('ref-1', {
      affiliation: 'teacher',
      relationshipLength: '2 years',
      rejectionReason: 'none',
      additionalInfo: 'great',
      patient: 1,
      positiveRoleModel: 1,
      agreeableAndApproachable: 1,
      communicatesEffectively: 1,
      trustworthyWithChildren: 1,
    })
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.REFERENCE_FORM_SUBMITTED,
      {
        event: EVENTS.REFERENCE_FORM_SUBMITTED,
        userId: 'user-1',
        referenceId: 'ref-1',
      }
    )
    expect(wrapper.text()).toContain('Reference submitted!')
  })

  it.each([
    [
      networkErrorFromServer(404, { err: 'Not found' }),
      'still listed as a reference',
    ],
    [
      networkErrorFromServer(500, { err: 'boom' }),
      'Error submitting form, please try again.',
    ],
    [networkFailure(), 'Error submitting form, please try again.'],
  ])('shows the matching error when saving fails', async (failure, message) => {
    vi.spyOn(NetworkService, 'saveReferenceForm').mockRejectedValue(failure)
    const wrapper = await mountAndFill()

    await wrapper.find('[data-testid="reference-form-submit"]').trigger('click')
    await flushPromises()

    expect(
      wrapper.find('[data-testid="reference-form-error"]').text()
    ).toContain(message)
  })
})
