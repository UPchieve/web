import MemberTitleModal from '@/components/NTHS/MemberTitleModal.vue'
import { titleChoices } from '@/services/NTHSRosterService'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

enableAutoUnmount(afterEach)

function getWrapper() {
  const resolveTitle = vi.fn()
  const wrapper = mount(MemberTitleModal, {
    props: {
      heading: 'Change title',
      choices: titleChoices({ userId: 'sam' }, [], false),
      current: 'Executive Board Member',
      acceptText: 'Save',
      resolveTitle,
    },
  })
  return { wrapper, resolveTitle }
}

describe('MemberTitleModal', () => {
  it('resolves null when No title is chosen and saved', async () => {
    const { wrapper, resolveTitle } = getWrapper()

    await wrapper.find('[data-testid="title-choice-none"] input').setValue(true)
    await wrapper.find('[data-testid="title-choice-save"]').trigger('click')

    expect(resolveTitle).toHaveBeenCalledWith(null)
  })

  it('resolves undefined on cancel', async () => {
    const { wrapper, resolveTitle } = getWrapper()

    await wrapper.find('[data-testid="title-choice-cancel"]').trigger('click')

    expect(resolveTitle).toHaveBeenCalledWith(undefined)
  })
})
