import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TranscribedMessage from '@/views/SessionView/SessionChat/TranscribedMessage.vue'

describe('TranscribedMessage', () => {
  it('offers a live listening action when available', async () => {
    const wrapper = mount(TranscribedMessage, {
      props: { message: { contents: 'Hello' }, canListen: true },
    })
    await wrapper
      .get('button[aria-label="Listen to live audio"]')
      .trigger('click')
    expect(wrapper.emitted('listen')).toHaveLength(1)
  })

  it('renders a non-interactive icon when listening is unavailable', () => {
    const wrapper = mount(TranscribedMessage, {
      props: { message: { contents: 'Hello' }, canListen: false },
    })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
