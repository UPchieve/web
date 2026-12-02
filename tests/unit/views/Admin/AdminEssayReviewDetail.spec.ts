import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import AdminEssayReviewDetail from '@/views/Admin/AdminEssayReviewDetail.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'

const { route, go } = vi.hoisted(() => ({
  route: { params: { submissionId: 'sub-1' } },
  go: vi.fn(),
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ go }),
}))

beforeEach(() => {
  vi.spyOn(NetworkService, 'adminGetEssayReview').mockResolvedValue({
    essayReview: {
      id: 'sub-1',
      userId: 'user-1',
      essay: 'Essay text',
      subject: 'applicationEssays',
      status: 'pending',
      submittedAt: '2026-01-01T00:00:00Z',
      studentEmail: 'student@example.com',
      wordCount: 10,
      characterCount: 50,
      reviewReasons: [],
      reviews: [],
      finalReviews: ['A final review', '', ''],
    },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('shows the server text for a 422 response', async () => {
  vi.spyOn(NetworkService, 'adminSendEssayReviews').mockRejectedValue(
    networkErrorFromServer(422, { err: 'Reviews already sent' })
  )
  const wrapper = mount(AdminEssayReviewDetail)
  await flushPromises()
  await wrapper.get('[data-testid="send-reviews"]').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-testid="update-error"]').text()).toBe(
    'Reviews already sent'
  )
})

it('shows the generic message for a 500 response', async () => {
  vi.spyOn(NetworkService, 'adminSendEssayReviews').mockRejectedValue(
    networkErrorFromServer(500, { err: 'Server exploded' })
  )
  const wrapper = mount(AdminEssayReviewDetail)
  await flushPromises()
  await wrapper.get('[data-testid="send-reviews"]').trigger('click')
  await flushPromises()
  const text = wrapper.get('[data-testid="update-error"]').text()
  expect(text).not.toBe('')
  expect(text).not.toContain('Server exploded')
})
