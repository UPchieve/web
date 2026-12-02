import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import SignUpForms from '@/views/SignupView/SignUpForms.vue'

const SlotOnly = defineComponent({
  setup(_props, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const stubPage = { render: () => h('div') }
const FormPageTemplateStub = SlotOnly

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/p', component: stubPage },
      { path: '/r/:reset*', component: stubPage },
      { path: '/next', component: stubPage },
    ],
  })
}

function pageWith(submitAction: unknown) {
  return {
    submitAction,
    rows: [
      {
        classes: 'row',
        elements: [
          {
            element: 'FormInput',
            props: { name: 'first', id: 'first', testid: 'first' },
          },
          {
            element: 'FormInput',
            props: { name: 'second', id: 'second', testid: 'second' },
            showIf: (form: Record<string, unknown>) => form.first === 'show',
          },
          {
            element: 'button',
            content: 'Go',
            props: { type: 'button', 'data-testid': 'go' },
            submitAction,
          },
        ],
      },
    ],
  }
}

async function mountAt(path: string, getPageDetails: unknown) {
  const router = buildRouter()
  await router.push(path)
  const wrapper = mount(SignUpForms, {
    props: { getPageDetails: getPageDetails as never },
    global: {
      plugins: [router],
      stubs: { FormPageTemplate: FormPageTemplateStub },
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('SignUpForms', () => {
  let submit: ReturnType<typeof vi.fn>

  beforeEach(() => {
    submit = vi.fn(async () => [{ path: '/next' }, null])
  })

  test('submits the typed values merged with the route query and navigates to the next page', async () => {
    const { wrapper, router } = await mountAt('/p?x=1', async () =>
      pageWith(submit)
    )

    await wrapper.get('[data-testid="first"]').setValue('show')
    await wrapper.get('[data-testid="go"]').trigger('click')
    await flushPromises()

    expect(submit).toHaveBeenCalledWith({ first: 'show', x: '1' })
    expect(router.currentRoute.value.path).toBe('/next')
  })

  test('shows an element only once its showIf passes', async () => {
    const { wrapper } = await mountAt('/p', async () => pageWith(submit))
    expect(wrapper.find('[data-testid="second"]').exists()).toBe(false)

    await wrapper.get('[data-testid="first"]').setValue('show')

    expect(wrapper.find('[data-testid="second"]').exists()).toBe(true)
  })

  test.each([
    {
      name: 'the error the submit action returns',
      action: async () => [null, 'Bad thing'],
      shown: 'Bad thing',
    },
    {
      name: 'a fallback when the submit action throws',
      action: async () => {
        throw new Error('boom')
      },
      shown: 'Unknown server error',
    },
  ])('shows $name', async ({ action, shown }) => {
    const { wrapper } = await mountAt('/p', async () => pageWith(action))

    await wrapper.get('[data-testid="go"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-testid="form-errors"]').text()).toContain(shown)
  })

  test('shows the error from the route query', async () => {
    const { wrapper } = await mountAt('/p?error=Oops', async () =>
      pageWith(submit)
    )

    expect(wrapper.get('[data-testid="form-errors"]').text()).toContain('Oops')
  })

  test('loads the next page and drops reset fields when the route changes', async () => {
    const getPageDetails = vi.fn(async () => pageWith(submit))
    const { wrapper, router } = await mountAt('/p', getPageDetails)
    await wrapper.get('[data-testid="first"]').setValue('typed')
    getPageDetails.mockClear()

    await router.push('/r/first')
    await flushPromises()
    expect(getPageDetails).toHaveBeenCalledTimes(1)

    await wrapper.get('[data-testid="go"]').trigger('click')
    await flushPromises()

    expect(submit).toHaveBeenCalledWith({})
  })
})
