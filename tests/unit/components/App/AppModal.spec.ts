import { mount, type VueWrapper } from '@vue/test-utils'
import { useAppModalStore, type AppModalPayload } from '@/stores/app/modal'
import AppModal from '@/components/App/AppModal/index.vue'
import ModalTemplate from '@/components/App/AppModal/ModalTemplate.vue'
import SubjectSelectionModal from '@/views/DashboardView/StudentDashboard/SubjectSelection/SubjectSelectionModal.vue'
import { afterEach, describe, expect, it } from 'vitest'

const getWrapper = async (
  state: {
    component?: AppModalPayload['component']
    modalTemplateProps?: object
  } = {}
) => {
  state = { component: undefined, modalTemplateProps: {}, ...state }

  const modalStore = useAppModalStore()
  modalStore.show({
    component: state.component,
    data: state.modalTemplateProps,
  })

  return mount(AppModal, {
    attachTo: window.document.body,
  })
}

describe('AppModal', () => {
  let wrapper: VueWrapper
  afterEach(() => {
    if (wrapper) {
      wrapper?.unmount()
    }
  })
  it('renders ModalTemplate', async () => {
    const state = {
      modalTemplateProps: { backText: 'Back', acceptText: 'Okay' },
    }
    wrapper = await getWrapper(state)
    const modal = wrapper.findComponent(ModalTemplate)
    expect(modal.exists()).toBe(true)
    expect(modal.props().backText).toEqual(state.modalTemplateProps.backText)
    expect(modal.props().acceptText).toEqual(
      state.modalTemplateProps.acceptText
    )
  })

  it('renders SubjectSelectionModal', async () => {
    const state = { component: 'SubjectSelectionModal', modalTemplateProps: {} }
    wrapper = await getWrapper(state)
    wrapper.findComponent(ModalTemplate)
    const modal = wrapper.findComponent(SubjectSelectionModal)
    expect(modal.exists()).toBe(true)
    expect(modal.props().modalData).toEqual(state.modalTemplateProps)
  })
})
