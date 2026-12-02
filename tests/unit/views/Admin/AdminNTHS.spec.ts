import AdminNTHS from '@/views/Admin/AdminNTHS.vue'
import NetworkService from '@/services/NetworkService'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

const CHAPTER_ID = '11111111-1111-4111-8111-111111111111'
const SERVER_TEXT =
  'Could not mark NTHS chapter X as official: Missing chapter advisors'

describe('AdminNTHS', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    [
      'the server text for a server error',
      () => networkErrorFromServer(500, { err: SERVER_TEXT }),
      SERVER_TEXT,
    ],
    [
      'the network message for a network failure',
      () => networkFailure(),
      'Network Error',
    ],
  ])(
    'shows %s when the affiliation call fails',
    async (_name, makeError, text) => {
      vi.spyOn(
        NetworkService,
        'adminNTHSAffiliateWithSchool'
      ).mockRejectedValue(makeError())
      const wrapper = mount(AdminNTHS)

      await wrapper.get('textarea').setValue(CHAPTER_ID)
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(wrapper.get('[data-testid=form-text-area-error]').text()).toBe(
        text
      )
    }
  )
})
