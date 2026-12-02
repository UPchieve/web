import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BackgroundInfo from '@/components/Admin/BackgroundInfo.vue'

it('lists arrays joined, object entries by sub key, and skips empty values', () => {
  const wrapper = mount(BackgroundInfo, {
    props: {
      user: {
        occupation: ['Teacher', 'Engineer'],
        experience: { tutoring: '2 years', mentoring: 'some' },
        country: 'USA',
        state: '',
        city: undefined,
        languages: [],
      },
    },
  })

  expect(wrapper.text()).toBe(
    'occupationTeacher, Engineertutoring experience2 yearsmentoring experiencesomecountryUSA'
  )
})

it('renders a value containing http as a link', () => {
  const wrapper = mount(BackgroundInfo, {
    props: {
      user: { linkedInUrl: 'https://linkedin.com/in/ada', city: 'Albany' },
    },
  })

  expect(wrapper.html()).toContain('href="https://linkedin.com/in/ada"')
  expect(wrapper.html()).not.toContain('href="Albany"')
})
