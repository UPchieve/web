import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AcceptPresidency from '@/components/NTHS/Renewal/AcceptPresidency.vue'

describe('AcceptPresidency', () => {
  it('words the 40-hours commitment with the school year it runs to', () => {
    const wrapper = mount(AcceptPresidency, {
      props: { chapterName: 'Lincoln High NTHS', schoolYearEnd: 2028 },
    })

    expect(wrapper.text()).toContain('40 hours of free tutoring by June 2028')
  })
})
