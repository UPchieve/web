import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ReportSessionModal from '@/views/SessionView/ReportSessionModal.vue'
import LargeButton from '@/components/LargeButton.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import NetworkService from '@/services/NetworkService'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import {
  studentReportReasonOptions,
  volunteerReportReasonOptions,
} from '@/consts'

vi.mock('@/services/NetworkService')

const REASON = studentReportReasonOptions[2]
const toggleReportSubmitted = vi.fn()

function mountModal(userType: string, source: 'session' | 'recap' = 'session') {
  useUserStore().setUser({ userType })
  const hide = vi.spyOn(useAppModalStore(), 'hide')
  const wrapper = shallowMount(ReportSessionModal, {
    props: {
      modalData: {
        currentSession: { id: 'session-1' },
        source,
        toggleReportSubmitted,
      },
    },
    global: { renderStubDefaultSlot: true },
  })
  return { wrapper, hide }
}

function button(
  wrapper: ReturnType<typeof mountModal>['wrapper'],
  text: string
) {
  const found = wrapper
    .findAllComponents(LargeButton)
    .find((b) => b.text() === text)
  if (!found) throw new Error(`No ${text} button`)
  return found
}

async function fillAndSubmit(
  wrapper: ReturnType<typeof mountModal>['wrapper']
) {
  await wrapper.getComponent(FormSelect).setValue(REASON)
  await wrapper.get('textarea').setValue('it was bad')
  await button(wrapper, 'Report').trigger('click')
  await flushPromises()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
})

it.each([
  {
    userType: 'student',
    link: 'help.upchieve.org',
    firstReason: studentReportReasonOptions[0],
  },
  {
    userType: 'volunteer',
    link: 'reporting-guidelines.pdf',
    firstReason: volunteerReportReasonOptions[0],
  },
])(
  'shows the $userType guidelines and reasons',
  ({ userType, link, firstReason }) => {
    const { wrapper } = mountModal(userType)

    expect(wrapper.get('a').attributes('href')).toContain(link)
    expect(wrapper.getComponent(FormSelect).props('options')?.[0]).toBe(
      firstReason
    )
  }
)

it('disables Report until a reason is chosen', async () => {
  const { wrapper } = mountModal('student')
  const submit = button(wrapper, 'Report')
  expect(submit.attributes('disabled')).toBeDefined()

  await wrapper.getComponent(FormSelect).setValue(REASON)
  expect(submit.attributes('disabled')).toBeUndefined()
})

it('reports the session, flags it submitted and closes', async () => {
  vi.mocked(NetworkService.reportSession).mockResolvedValue({} as never)
  const { wrapper, hide } = mountModal('student', 'recap')

  await fillAndSubmit(wrapper)

  expect(NetworkService.reportSession).toHaveBeenCalledWith({
    sessionId: 'session-1',
    reportReason: REASON,
    reportMessage: 'it was bad',
    source: 'recap',
  })
  expect(toggleReportSubmitted).toHaveBeenCalled()
  expect(hide).toHaveBeenCalled()
})

it('shows an error and stays open when the report fails', async () => {
  vi.mocked(NetworkService.reportSession).mockRejectedValue(new Error('x'))
  const { wrapper, hide } = mountModal('student')

  await fillAndSubmit(wrapper)

  expect(wrapper.get('.report-modal__error').text()).toBe(
    'Failed to submit report. Please try again.'
  )
  expect(toggleReportSubmitted).not.toHaveBeenCalled()
  expect(hide).not.toHaveBeenCalled()
})

it('closes on Cancel', async () => {
  const { wrapper, hide } = mountModal('student')
  await button(wrapper, 'Cancel').trigger('click')
  expect(hide).toHaveBeenCalled()
})
