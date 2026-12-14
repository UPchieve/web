import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import ContactView from '@/views/ContactView.vue'

const getWrapper = (
  isAuthenticated = true,
  userType: string | undefined = 'student',
  isVerified = true
) => {
  useUserStore().setUser({
    id: isAuthenticated ? '123' : undefined,
    userType,
    verified: isVerified,
    email: 'avalid@email.com',
  })

  return shallowMount(ContactView)
}

describe('ContactView', () => {
  it('renders ContactView', () => {
    const wrapper = getWrapper(true, 'student', true)
    expect(wrapper.findComponent(ContactView).exists()).toBe(true)
    expect(wrapper.find('.contact__header').text()).toEqual('Contact Us')
  })

  it('renders ContactView for a logged in user', () => {
    const wrapper = getWrapper(true, 'student', true)
    expect(wrapper.find('#contact-form-email').exists()).toBeFalsy()
  })

  it('renders ContactView for an anonymous user', () => {
    const wrapper = getWrapper(false, undefined, false)
    expect(wrapper.find('#contact-form-email').exists()).toBeTruthy()
    expect(wrapper.find('#contact-form-email').isVisible()).toBeTruthy()
  })
})
