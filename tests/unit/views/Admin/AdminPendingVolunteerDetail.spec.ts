import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import AdminPendingVolunteerDetail from '@/views/Admin/AdminPendingVolunteerDetail.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'
import type { UserForAdminDetailWithRoleContextPublic } from '@/types/users'

const volunteer = {
  id: 'volunteer-1',
  photoIdStatus: 'SUBMITTED',
  photoUrl: 'https://example.com/photo.png',
  occupation: ['Engineer'],
  country: 'US',
} as UserForAdminDetailWithRoleContextPublic

afterEach(() => {
  vi.restoreAllMocks()
})

async function save(status: string) {
  const wrapper = mount(AdminPendingVolunteerDetail, { props: { volunteer } })
  await wrapper.get('select').setValue(status)
  await wrapper.get('button').trigger('click')
  await flushPromises()
  return wrapper
}

it('submits the chosen photo id status', async () => {
  const review = vi
    .spyOn(NetworkService, 'adminReviewPendingVolunteer')
    .mockResolvedValue(undefined)
  const wrapper = await save('APPROVED')
  expect(review).toHaveBeenCalledWith({
    volunteerId: 'volunteer-1',
    data: { photoIdStatus: 'APPROVED', volunteerId: 'volunteer-1' },
  })
  expect(wrapper.text()).not.toContain('There was an error')
})

it('shows an error when the review fails', async () => {
  vi.spyOn(NetworkService, 'adminReviewPendingVolunteer').mockRejectedValue(
    networkErrorFromServer(500, { err: 'x' })
  )
  const wrapper = await save('REJECTED')
  expect(wrapper.text()).toContain(
    "There was an error updating the volunteer's status."
  )
})
