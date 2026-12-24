// TODO: Review this test module.

import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MessageTranslation from '@/views/SessionView/SessionChat/MessageTranslation.vue'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import { useUserStore } from '@/stores/user'
import type { SessionTranslation } from '@/types/sessions'

const translated: SessionTranslation = {
  user: 'student',
  contents: 'hola',
  translation: 'hello',
  outcome: 'translated',
}

function mountAsCoach(translation?: SessionTranslation) {
  useUserStore().setUser({ id: 'coach' })
  if (translation) useSessionTranslationsStore().addTranslation(translation)
  return mount(MessageTranslation, {
    props: { message: translation ?? { user: 'student', contents: 'hola' } },
  })
}

describe('MessageTranslation', () => {
  // TODO: Review test.
  it("shows the partner's translation and toggles to the original", async () => {
    const wrapper = mountAsCoach(translated)
    expect(wrapper.text()).toContain('hello')
    expect(wrapper.text()).not.toContain('hola')
    expect(wrapper.get('button').text()).toBe('Show original')

    await wrapper.get('button').trigger('click')
    expect(wrapper.text()).toContain('hola')
    expect(wrapper.text()).not.toContain('hello')
    expect(wrapper.get('button').text()).toBe('Hide original')

    await wrapper.get('button').trigger('click')
    expect(wrapper.text()).toContain('hello')
  })

  // TODO: Review test.
  it('shows a message with no translation as it was written', () => {
    expect(mountAsCoach().text()).toBe('hola')
  })

  it('lets an untranslated message set its own direction', () => {
    const wrapper = mount(MessageTranslation, {
      attachTo: document.body,
      props: { message: { contents: 'كيف أحل المعادلة 2x + 3 = 11؟' } },
    })
    const text = wrapper.get('span span').element
    expect(getComputedStyle(text).direction).toBe('rtl')
    wrapper.unmount()
  })

  // TODO: Review test.
  it('shows the original with a note when the translation failed', () => {
    const wrapper = mountAsCoach({
      ...translated,
      translation: undefined,
      outcome: 'failed',
    })
    expect(wrapper.text()).toContain('hola')
    expect(wrapper.text()).toContain('Translation unavailable')
  })

  // TODO: Review test.
  it('leaves your own messages as you wrote them', () => {
    const wrapper = mountAsCoach({ ...translated, user: 'coach' })
    expect(wrapper.text()).toBe('hola')
  })

  // TODO: Review test.
  it('offers no original when only the spacing changed', () => {
    const wrapper = mountAsCoach({
      ...translated,
      contents: '2x + 3 = 7',
      translation: '2 x + 3 = 7',
    })
    expect(wrapper.text()).toBe('2x + 3 = 7')
  })
})
