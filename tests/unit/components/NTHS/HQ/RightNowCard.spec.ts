import RightNowCard from '@/components/NTHS/HQ/RightNowCard.vue'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const item = {
  key: 'name-your-chapter',
  order: 1,
  title: 'Name your chapter',
  description: 'Choose a name',
  resources: [],
  checkable: true,
  skippable: false,
  status: 'incomplete' as const,
}

describe('RightNowCard', () => {
  it('links to the task without a checkbox', () => {
    const wrapper = mount(RightNowCard, {
      props: { item },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.get('[data-testid="right-now-line"]').text()).toBe(
      item.title
    )
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({
      path: '/groups/to-do',
      query: { task: item.key },
    })
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
    expect(wrapper.get('h2').text()).toBe('Right now')
  })
  it('uses the ongoing heading for an all-year suggestion', () => {
    const wrapper = mount(RightNowCard, {
      props: { item, isSuggestion: true },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.get('h2').text()).toBe('Keep it going')
  })
  it('shows a loading placeholder and hides the card when there is no task', async () => {
    const wrapper = mount(RightNowCard, { props: { isLoading: true } })
    expect(wrapper.find('[data-testid="right-now-loading"]').exists()).toBe(
      true
    )
    expect(wrapper.get('[role="status"]').attributes('aria-label')).toBe(
      'Loading your next step'
    )
    await wrapper.setProps({ isLoading: false })
    expect(wrapper.find('[data-testid="right-now"]').exists()).toBe(false)
  })
})
