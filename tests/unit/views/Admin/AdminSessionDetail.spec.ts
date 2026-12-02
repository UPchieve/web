import { flushPromises, shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routeLocationKey, routerKey } from 'vue-router'
import AdminSessionDetail from '@/views/Admin/AdminSessionDetail.vue'
import NetworkService from '@/services/NetworkService'
import { networkErrorFromServer } from '../../helpers/network-error'

const go = vi.fn()

const user = (id: string, firstName: string) => ({
  id,
  firstName,
  createdAt: '2024-01-01T00:00:00Z',
  pastSessions: [],
})

const baseSession = {
  _id: 's1',
  id: 's1',
  subTopic: 'algebra one',
  createdAt: '2024-03-05T15:04:05Z',
  student: user('student-1', 'Stu'),
  messages: [],
  photos: [],
  toReview: false,
  toolType: 'other',
  surveyResponses: {},
}

async function mountPage(session: Record<string, unknown> = {}) {
  vi.spyOn(NetworkService, 'adminGetSession').mockResolvedValue({
    session: { ...baseSession, ...session },
  } as never)
  const route = { params: { sessionId: 's1' } }
  const router = { go }
  const wrapper = shallowMount(AdminSessionDetail, {
    global: {
      stubs: { RouterLink: true },
      mocks: { $route: route, $router: router },
      provide: {
        [routeLocationKey as symbol]: route,
        [routerKey as symbol]: router,
      },
    },
  })
  await flushPromises()
  return wrapper
}

describe('AdminSessionDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads the session named in the route', async () => {
    await mountPage()
    expect(NetworkService.adminGetSession).toHaveBeenCalledWith('s1')
  })

  it('goes back one page', async () => {
    const wrapper = await mountPage()
    await wrapper.get('[data-testid="back"]').trigger('click')
    expect(go).toHaveBeenCalledWith(-1)
  })

  it.each([
    ['the student', { endedBy: 'student-1' }, 'Ended by Stu (Student)'],
    [
      'the volunteer',
      { endedBy: 'vol-1', volunteer: user('vol-1', 'Vol') },
      'Ended by Vol (Volunteer)',
    ],
    ['someone else', { endedBy: 'other' }, 'Ended by System or Admin'],
    ['nobody', {}, 'Ended by System or Admin'],
  ])('shows who ended it: %s', async (_label, session, expected) => {
    const wrapper = await mountPage({
      endedAt: '2024-03-05T16:00:00Z',
      ...session,
    })
    expect(wrapper.get('[data-testid="ended-by"]').text()).toBe(expected)
  })

  it.each([
    ['Chrome WebView', 'x', undefined, 'Mobile app'],
    ['WebKit', 'x', undefined, 'Mobile app'],
    ['Safari', 'Apple', undefined, 'Mobile web'],
    ['Chrome', 'Pixel', 'Android', 'Mobile web'],
    ['Chrome', 'Dell', 'Windows', 'Desktop'],
  ])(
    'labels the device for %s on %s %s',
    async (browser, device, operatingSystem, expected) => {
      const wrapper = await mountPage({
        userAgent: { browser, device, operatingSystem },
      })
      expect(wrapper.get('[data-testid="device"]').text()).toBe(
        `${expected} - ${device}`
      )
    }
  )

  describe('review', () => {
    it('submits the checked state', async () => {
      const update = vi
        .spyOn(NetworkService, 'adminUpdateSession')
        .mockResolvedValue(undefined)
      const wrapper = await mountPage({ toReview: true })
      await wrapper.get('[data-testid="review-checkbox"]').trigger('click')
      expect(update).toHaveBeenCalledWith('s1', {
        reviewed: true,
        toReview: false,
      })
      expect(wrapper.find('[data-testid="review-error"]').exists()).toBe(false)
    })

    it('shows an error when the update fails', async () => {
      vi.spyOn(NetworkService, 'adminUpdateSession').mockRejectedValue(
        networkErrorFromServer(500, { err: 'x' })
      )
      const wrapper = await mountPage({ toReview: true })
      await wrapper.get('[data-testid="review-checkbox"]').trigger('click')
      await flushPromises()
      expect(wrapper.find('[data-testid="review-error"]').exists()).toBe(true)
    })
  })
})
