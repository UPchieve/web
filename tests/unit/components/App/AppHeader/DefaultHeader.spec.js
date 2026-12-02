import { RouterLinkStub, shallowMount } from '@vue/test-utils'
import { useAppStore } from '@/stores/app'
import DefaultHeader from '@/components/App/AppHeader/DefaultHeader.vue'

const getWrapper = (mobileMode = false) => {
  useAppStore().mobileMode = mobileMode

  return shallowMount(DefaultHeader, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
      },
    },
  })
}

test('renders the UPchieve logo in mobileMode', () => {
  const wrapper = getWrapper(true)
  expect(wrapper.classes()).toEqual(['DefaultHeader'])

  const logo = wrapper.find('.DefaultHeader-logo')
  expect(logo.exists()).toBe(true)
  expect(logo.element.tagName).toBe('IMG')
  expect(logo.attributes('src')).toBeDefined()
})

it('renders the UPchieve logo when not in mobileMode', () => {
  const wrapper = getWrapper()
  const logo = wrapper.find('.DefaultHeader-logo')
  expect(logo.exists()).toBe(true)
  expect(logo.element.tagName).toBe('IMG')
  expect(logo.attributes('src')).toBeDefined()
})
