import AdminNTHS from '@/views/Admin/AdminNTHS.vue'
import NetworkService, {
  type NTHSApprovalResult,
} from '@/services/NetworkService'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../helpers/network-error'

const CHAPTER_ID = '11111111-1111-4111-8111-111111111111'
const OTHER_ID = '22222222-2222-4222-8222-222222222222'
const SERVER_TEXT =
  'Could not mark NTHS chapter X as official: Missing chapter advisors'

async function submit(ids: string, results: NTHSApprovalResult[]) {
  const approve = vi
    .spyOn(NetworkService, 'adminNTHSAffiliateWithSchool')
    .mockResolvedValue({ results })
  const wrapper = mount(AdminNTHS)
  await wrapper.get('textarea').setValue(ids)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  return { wrapper, approve, box: wrapper.get('textarea').element }
}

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

  it('says how many were approved and empties the box', async () => {
    const { wrapper, box } = await submit(CHAPTER_ID, [
      { chapterId: CHAPTER_ID, status: 'approved' },
    ])

    expect(wrapper.get('[role=status]').text()).toBe('1 chapter approved.')
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(box.value).toBe('')
  })

  it.each([
    ['missingAdvisor', 'No advisor on file'],
    ['closed', 'Chapter is closed'],
    ['notFound', 'Not found'],
    ['failed', 'Something went wrong, and some people may have been emailed'],
  ] as const)(
    'keeps only the chapter that was not approved and says why: %s',
    async (status, reason) => {
      const { wrapper, box } = await submit(`${CHAPTER_ID}, ${OTHER_ID}`, [
        { chapterId: CHAPTER_ID, status: 'approved' },
        { chapterId: OTHER_ID, status },
      ])

      const alert = wrapper.get('[role=alert]').text()
      expect(alert).toContain(`${OTHER_ID} (${reason})`)
      expect(alert).not.toContain(CHAPTER_ID)
      expect(wrapper.get('[role=status]').text()).toBe('1 chapter approved.')
      expect(box.value).toBe(OTHER_ID)
    }
  )

  it('says which chapters were already approved', async () => {
    const { wrapper, box } = await submit(CHAPTER_ID, [
      { chapterId: CHAPTER_ID, status: 'alreadyApproved' },
    ])

    expect(wrapper.get('[role=status]').text()).toBe(
      `Already approved, so no new email was sent: ${CHAPTER_ID}`
    )
    expect(box.value).toBe('')
  })

  it('sends a chapter pasted twice only once', async () => {
    const { approve } = await submit(`${CHAPTER_ID}, ${CHAPTER_ID}`, [
      { chapterId: CHAPTER_ID, status: 'approved' },
    ])

    expect(approve).toHaveBeenCalledWith({ chapterIds: [CHAPTER_ID] })
  })
})
