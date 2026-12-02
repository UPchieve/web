import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

import NetworkService from '@/services/NetworkService'
import StudentAssignmentView from '@/views/StudentAssignmentView.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

const ASSIGNMENT = {
  id: 'a1',
  isRequired: true,
  title: 'Fractions practice',
  description: 'Do the worksheet',
}

type AssignmentById = Awaited<
  ReturnType<typeof NetworkService.getAssignmentById>
>
type AssignmentDocuments = Awaited<
  ReturnType<typeof NetworkService.getAssignmentDocuments>
>

const noDocuments: AssignmentDocuments = { assignmentDocuments: [] }

function mountView() {
  return mount(StudentAssignmentView, { props: { assignmentId: 'a1' } })
}

describe('StudentAssignmentView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  test('shows the assignment and its documents', async () => {
    vi.spyOn(NetworkService, 'getAssignmentById').mockResolvedValue({
      assignment: { ...ASSIGNMENT },
    } as AssignmentById)
    vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue({
      assignmentDocuments: [{ name: 'worksheet.pdf', url: 'u' }],
    } as AssignmentDocuments)

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Fractions practice')
    expect(wrapper.text()).toContain('worksheet.pdf')
  })

  test.each([
    ['the assignment', 'getAssignmentById'],
    ['its documents', 'getAssignmentDocuments'],
  ] as const)(
    'shows the server error when loading %s fails',
    async (_, method) => {
      vi.spyOn(NetworkService, 'getAssignmentById').mockResolvedValue({
        assignment: { ...ASSIGNMENT },
      } as AssignmentById)
      vi.spyOn(NetworkService, 'getAssignmentDocuments').mockResolvedValue(
        noDocuments
      )
      vi.spyOn(NetworkService, method).mockRejectedValue(
        networkErrorFromServer(404, { err: 'Assignment is gone' })
      )

      const wrapper = mountView()
      await flushPromises()

      expect(wrapper.text()).toContain('Error: Assignment is gone')
    }
  )

  test('shows a fallback error when the request gets no response', async () => {
    vi.spyOn(NetworkService, 'getAssignmentById').mockRejectedValue(
      networkFailure()
    )

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('Error: Unknown error')
  })
})
