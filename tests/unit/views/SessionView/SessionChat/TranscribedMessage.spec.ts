import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TranscribedMessage from '@/views/SessionView/SessionChat/TranscribedMessage.vue'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import { useUserStore } from '@/stores/user'

describe('TranscribedMessage', () => {
  // TODO: Review test.
  it('shows the translation of what the partner said', () => {
    useUserStore().setUser({ id: 'coach' })
    useSessionTranslationsStore().addTranslation({
      user: 'student',
      contents: 'hola',
      translation: 'hello',
      outcome: 'translated',
    })
    const wrapper = mount(TranscribedMessage, {
      props: { message: { user: 'student', contents: 'hola' } },
    })
    expect(wrapper.text()).toContain('hello')
  })

  // TODO: Review test.
  it('shows a live caption as it was heard', () => {
    const wrapper = mount(TranscribedMessage, {
      props: { message: { contents: 'hola' } },
    })
    expect(wrapper.text()).toBe('hola')
  })
})
