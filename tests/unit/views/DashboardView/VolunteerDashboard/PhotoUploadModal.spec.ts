import { it, expect, vi, beforeEach, describe } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import PhotoUploadModal from '@/views/DashboardView/VolunteerDashboard/PhotoUploadModal.vue'
import NetworkService from '@/services/NetworkService'
import * as ImagePipeline from '@/utils/image-pipeline'
import { useUserStore } from '@/stores/user'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../../helpers/network-error'

vi.mock('@/utils/image-pipeline')

const DEFAULT_USER = {
  photoIdStatus: null,
  roleContext: {
    roles: ['volunteer'],
  },
}
function getWrapper(
  overrides: { user?: { state?: { user?: Record<string, unknown> } } } = {},
  closeModal: () => void = () => {}
) {
  useUserStore().setUser({
    ...DEFAULT_USER,
    ...(overrides?.user?.state?.user ?? {}),
  })
  return mount(PhotoUploadModal, { props: { closeModal } })
}

async function selectFile(wrapper: VueWrapper, file: File) {
  const input = wrapper.get('[data-testid="photo-upload-file-input"]')
  const files = new DataTransfer()
  files.items.add(file)
  ;(input.element as HTMLInputElement).files = files.files
  await input.trigger('change')
}

async function submit(wrapper: VueWrapper) {
  await wrapper.get('[data-testid="submit-photo-btn"]').trigger('click')
  await flushPromises()
}

const pageText = (wrapper: VueWrapper) => wrapper.text()

it.each([null, 'empty'])(
  'Renders regular help message',
  async (photoIdStatus) => {
    const wrapper = getWrapper({
      user: {
        state: {
          user: { photoIdStatus },
        },
      },
    })
    const helpText = wrapper.find('[data-testid="help-text"]')
    expect(helpText.isVisible()).toEqual(true)
    expect(helpText.text()).toEqual('Questions? Check out our photo ID FAQs')
  }
)

it('Renders special help message if the last photo ID was rejected', async () => {
  const wrapper = getWrapper({
    user: {
      state: {
        user: { photoIdStatus: 'REJECTED' },
      },
    },
  })
  const helpText = wrapper.find('[data-testid="help-text"]')
  expect(helpText.isVisible()).toEqual(true)
  expect(helpText.text()).toEqual(
    'Your last photo ID was rejected. Check out our photo ID FAQs for tips on choosing an acceptable form of ID.'
  )
})

describe('submitPhoto', () => {
  const fakeFile = new File(['fake-image-bytes'], 'photo.png', {
    type: 'image/png',
  })

  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(ImagePipeline.processImage).mockResolvedValue(fakeFile)
    vi.spyOn(NetworkService, 'uploadVolunteerPhoto').mockRejectedValue(
      networkFailure()
    )
  })

  it('shows the server error message when the upload is rejected', async () => {
    vi.mocked(NetworkService.uploadVolunteerPhoto).mockRejectedValueOnce(
      networkErrorFromServer(422, {
        err: "This image can't be uploaded because it doesn't meet our content guidelines. Please choose a different file.",
      })
    )

    const wrapper = getWrapper()
    await selectFile(wrapper, fakeFile)
    await submit(wrapper)

    expect(pageText(wrapper)).toContain(
      "This image can't be uploaded because it doesn't meet our content guidelines. Please choose a different file."
    )
  })

  it('shows a generic error message when the upload fails without a server message', async () => {
    const wrapper = getWrapper()
    await selectFile(wrapper, fakeFile)
    await submit(wrapper)

    expect(pageText(wrapper)).toContain(
      'Sorry, we had trouble uploading your photo.'
    )
  })
  it('marks the photo ID submitted and closes the modal on success', async () => {
    vi.mocked(NetworkService.uploadVolunteerPhoto).mockResolvedValueOnce({
      imageUrl: 'https://example.com/photo.png',
    })
    const closeModal = vi.fn()

    const wrapper = getWrapper({}, closeModal)
    await selectFile(wrapper, fakeFile)
    await submit(wrapper)

    expect(useUserStore().user.photoIdStatus).toBe('SUBMITTED')
    expect(closeModal).toHaveBeenCalledOnce()
  })
})

describe('ID photo size limit', () => {
  const maxSize = 4 * 1000000
  const makeFile = (size: number) =>
    new File([new Uint8Array(size)], 'photo.png', { type: 'image/png' })

  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(NetworkService, 'uploadVolunteerPhoto').mockRejectedValue(
      networkFailure()
    )
  })

  it('rejects a selected photo one byte over 4 MB', async () => {
    const wrapper = getWrapper()
    await selectFile(wrapper, makeFile(maxSize + 1))

    expect(pageText(wrapper)).toContain('Photo must be 4 MB or smaller.')
    expect(wrapper.find('[data-testid="uploaded-photo"]').exists()).toBe(false)
    expect(NetworkService.uploadVolunteerPhoto).not.toHaveBeenCalled()
  })

  it('accepts a selected photo exactly at 4 MB', async () => {
    const wrapper = getWrapper()
    const file = makeFile(maxSize)
    await selectFile(wrapper, file)

    expect(pageText(wrapper)).not.toContain('Photo must be 4 MB or smaller.')
    const preview = wrapper.get('[data-testid="uploaded-photo"]')
    URL.revokeObjectURL(preview.attributes('src') ?? '')
  })

  it('rejects a photo that exceeds 4 MB after conversion', async () => {
    const wrapper = getWrapper()
    await selectFile(wrapper, makeFile(100))
    vi.mocked(ImagePipeline.processImage).mockResolvedValue(
      makeFile(maxSize + 1)
    )

    await submit(wrapper)

    expect(pageText(wrapper)).toContain(
      'This photo is too large to upload. Please try a smaller photo, preferably in JPEG or PNG format (4 MB or less).'
    )
    expect(NetworkService.uploadVolunteerPhoto).not.toHaveBeenCalled()
    expect(useUserStore().user.photoIdStatus).toBeNull()
  })

  it('uploads a processed photo exactly at 4 MB', async () => {
    const wrapper = getWrapper()
    await selectFile(wrapper, makeFile(100))
    const processed = makeFile(maxSize)
    vi.mocked(ImagePipeline.processImage).mockResolvedValue(processed)

    await submit(wrapper)

    expect(NetworkService.uploadVolunteerPhoto).toHaveBeenCalledWith(processed)
  })
})
