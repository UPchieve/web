import ChapterHeader from '@/components/NTHS/HQ/ChapterHeader.vue'
import { impact } from '../../../fixtures/nths'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'

function header(props: { official: boolean; orientationPending: boolean }) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
  return mount(ChapterHeader, {
    props: {
      name: 'Test Chapter',
      isGroupAdmin: true,
      gated: props.orientationPending,
      orientationPending: props.orientationPending,
      impact: impact({ official: props.official }),
      referralCode: 'ref',
    },
    global: { plugins: [router] },
  })
}

describe('ChapterHeader status row', () => {
  it.each([
    {
      official: false,
      orientationPending: true,
      chip: undefined,
      orientation: true,
    },
    {
      official: true,
      orientationPending: true,
      chip: 'Official',
      orientation: true,
    },
    {
      official: false,
      orientationPending: false,
      chip: 'Pending',
      orientation: false,
    },
    {
      official: true,
      orientationPending: false,
      chip: 'Official',
      orientation: false,
    },
  ])(
    'official $official, orientation pending $orientationPending',
    ({ official, orientationPending, chip, orientation }) => {
      const wrapper = header({ official, orientationPending })

      const standing = wrapper.find('[data-testid="standing-chip"]')
      expect(standing.exists() ? standing.text() : undefined).toBe(chip)
      expect(wrapper.find('[data-testid="orientation-pending"]').exists()).toBe(
        orientation
      )
    }
  )
})
