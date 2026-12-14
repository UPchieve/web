import { expect, test } from 'vitest'
import { RouterLinkStub, shallowMount } from '@vue/test-utils'
import DefaultHeader from '@/components/App/AppHeader/DefaultHeader.vue'

test('links the UPchieve logo to the home page', () => {
  const wrapper = shallowMount(DefaultHeader, {
    global: { stubs: { RouterLink: RouterLinkStub } },
  })

  const link = wrapper.findComponent(RouterLinkStub)
  expect(link.props('to')).toBe('/')
  const logo = link.find('.DefaultHeader-logo')
  expect(logo.element.tagName).toBe('IMG')
  expect(logo.attributes('src')).toBeDefined()
})
