import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ReviewMaterialsView from '@/views/ReviewMaterialsView.vue'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { useUserStore } from '@/stores/user'

vi.mock('exponential-backoff', () => ({
  backOff: (request: () => Promise<unknown>) => request(),
}))

const materials = [
  {
    category: 'algebraOne',
    title: 'Linear equations',
    pdf: 'https://x/a.pdf',
    image: 'https://x/a.png',
  },
]

async function mountView(certifications: Record<string, unknown> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/training/review/:category',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push('/training/review/algebra-one')
  useUserStore().user = { certifications }
  const wrapper = mount(ReviewMaterialsView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('ReviewMaterialsView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(undefined)
  })

  it('requests the camel-cased category and lists the materials', async () => {
    const getMaterials = vi
      .spyOn(NetworkService, 'getReviewMaterials')
      .mockResolvedValue({ data: materials } as never)
    const wrapper = await mountView()
    expect(getMaterials).toHaveBeenCalledWith('algebraOne')
    expect(wrapper.find('[data-testid="https://x/a.pdf"]').text()).toContain(
      'Linear equations'
    )
  })

  it('shows the under-development message when there are no materials', async () => {
    vi.spyOn(NetworkService, 'getReviewMaterials').mockResolvedValue({
      data: [],
    } as never)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('currently under development')
  })

  it('shows the error message when loading fails', async () => {
    vi.spyOn(NetworkService, 'getReviewMaterials').mockRejectedValue(
      new Error('x')
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('Please try refreshing the page')
  })

  it.each([
    {
      name: 'not passed',
      certifications: { algebraOne: { passed: false } },
      visible: true,
    },
    {
      name: 'passed',
      certifications: { algebraOne: { passed: true } },
      visible: false,
    },
    { name: 'no certification', certifications: {}, visible: false },
  ])(
    'start quiz button with $name: $visible',
    async ({ certifications, visible }) => {
      vi.spyOn(NetworkService, 'getReviewMaterials').mockResolvedValue({
        data: materials,
      } as never)
      const wrapper = await mountView(certifications)
      expect(wrapper.find('[data-testid="btn-start-quiz"]').exists()).toBe(
        visible
      )
    }
  )
})
