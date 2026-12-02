import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import Whiteboard from '@/views/SessionView/Whiteboard.vue'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import { loadZwibblerScript } from '@/utils/third-party-loader'
import { processImage } from '@/utils/image-pipeline'
import { socket } from '@/socket'
import { networkErrorFromServer } from '../../helpers/network-error'

vi.mock('@/utils/third-party-loader', () => ({
  loadZwibblerScript: vi.fn(),
}))
vi.mock('@/utils/image-pipeline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/image-pipeline')>()),
  processImage: vi.fn(),
}))
vi.mock('@/socket', () => ({ socket: { emit: vi.fn() } }))
vi.mock('@/services/AnalyticsService')

vi.mock('@/services/LoggerService', () => ({
  default: {
    noticeError: vi.fn(),
  },
}))

const handleInitialTokenError = (
  Whiteboard as unknown as {
    methods: {
      handleInitialTokenError: (this: object, error: Error) => void
    }
  }
).methods.handleInitialTokenError

const loadZwibbler = (
  Whiteboard as unknown as {
    methods: { loadZwibbler: (this: object) => Promise<void> }
  }
).methods.loadZwibbler

const beforeUnmount = (
  Whiteboard as unknown as { beforeUnmount: (this: object) => Promise<void> }
).beforeUnmount

const aiWidgetMoving = (
  Whiteboard as unknown as {
    watch: { aiWidgetMoving: (this: object, current: boolean) => void }
  }
).watch.aiWidgetMoving

describe('Whiteboard', () => {
  it('shows the connection failure state when the initial token request fails', () => {
    const error = new Error('Token request failed')
    const zwibblerCtx = { setConfig: vi.fn() }
    const whiteboard = {
      isConnected: true,
      loadingText: 'Attempting to connect the whiteboard',
      zwibblerCtx,
      sessionId: 'session-id',
      isZwibserveSession: true,
    }

    handleInitialTokenError.call(whiteboard, error)

    expect(whiteboard.isConnected).toBe(false)
    expect(whiteboard.loadingText).toBeNull()
    expect(zwibblerCtx.setConfig).toHaveBeenCalledWith('readOnly', true)
    expect(LoggerService.noticeError).toHaveBeenCalledWith(error, {
      sessionId: 'session-id',
      isZwibserveSession: true,
    })
  })

  it("shows the connection failure state when Zwibbler's script fails to load", async () => {
    const error = new Error('Failed to load the Zwibbler script')
    vi.mocked(loadZwibblerScript).mockRejectedValueOnce(error)
    const whiteboard = {
      isConnected: true,
      loadingText: 'Attempting to connect the whiteboard',
      zwibblerCtx: null,
      sessionId: 'session-id',
      isZwibserveSession: false,
    }

    await loadZwibbler.call(whiteboard)

    expect(whiteboard.isConnected).toBe(false)
    expect(whiteboard.loadingText).toBeNull()
    expect(LoggerService.noticeError).toHaveBeenCalledWith(error, {
      sessionId: 'session-id',
      isZwibserveSession: false,
    })
  })

  it('creates no board when the whiteboard unmounts before Zwibbler loads', async () => {
    vi.mocked(loadZwibblerScript).mockResolvedValueOnce()
    const create = vi.fn()
    window.Zwibbler = { create }

    await loadZwibbler.call({ $refs: {}, zwibblerCtx: null })

    expect(create).not.toHaveBeenCalled()
    delete window.Zwibbler
  })

  it('leaves the shared session before waiting on the store when unmounting', () => {
    setActivePinia(createPinia())
    const zwibblerCtx = { leaveSharedSession: vi.fn(), destroy: vi.fn() }
    const whiteboard = {
      resetPartnerImageUploadStatus: vi.fn(() => new Promise(() => {})),
      removeListeners: vi.fn(),
      clearHeartBeat: vi.fn(),
      whiteboardToken: null,
      zwibblerCtx,
    }

    beforeUnmount.call(whiteboard)

    expect(whiteboard.removeListeners).toHaveBeenCalled()
    expect(zwibblerCtx.leaveSharedSession).toHaveBeenCalled()
    expect(zwibblerCtx.destroy).toHaveBeenCalled()
  })

  it.each([true, false])(
    'leaves the selected tool alone when the AI widget moves before the board exists (moving: %s)',
    (moving) => {
      const whiteboard = {
        zwibblerCtx: null,
        selectedTool: 'brush',
        previouslySelectedTool: 'pick',
      }

      aiWidgetMoving.call(whiteboard, moving)

      expect(whiteboard.selectedTool).toBe('brush')
    }
  )
})

type UploadPhotoThis = {
  blockSessionImageUpload: boolean
  isWhiteboardOpen: boolean
  mobileMode: boolean
  sessionId: string
  isZwibserveSession: boolean
  loadingText: string | null
  usePickTool: () => void
  insertPhoto: (url: string) => void
  handleImageFailedModeration: (failures: unknown) => void
  showErrorToast: (message: string) => void
  clearUploadImageTimeout: () => void
}

const uploadPhoto = (
  Whiteboard as unknown as {
    methods: {
      uploadPhoto: (
        this: UploadPhotoThis,
        uploadEvents: object
      ) => Promise<void>
    }
  }
).methods.uploadPhoto

describe('Whiteboard.uploadPhoto', () => {
  const file = new File(['x'], 'photo.png', { type: 'image/png' })
  function makeUploadEvents() {
    return {
      files: [file],
      dialogOpeningEvent: undefined,
      fileSelectionEvent: { target: { value: 'photo.png' } },
    }
  }

  function makeWhiteboard(): UploadPhotoThis {
    return {
      blockSessionImageUpload: false,
      isWhiteboardOpen: true,
      mobileMode: false,
      sessionId: 'session-id',
      isZwibserveSession: true,
      loadingText: null,
      usePickTool: vi.fn(),
      insertPhoto: vi.fn(),
      handleImageFailedModeration: vi.fn(),
      showErrorToast: vi.fn(),
      clearUploadImageTimeout: vi.fn(),
    }
  }

  beforeEach(() => {
    vi.mocked(processImage).mockResolvedValue(file)
    vi.mocked(LoggerService.noticeError).mockClear()
    vi.mocked(socket.emit).mockClear()
  })

  it('inserts the uploaded image when moderation passes', async () => {
    vi.spyOn(NetworkService, 'uploadSessionImage').mockResolvedValue({
      isClean: true,
      imageUrl: 'https://img/1.png',
    } as Awaited<ReturnType<typeof NetworkService.uploadSessionImage>>)
    const whiteboard = makeWhiteboard()

    const uploadEvents = makeUploadEvents()

    await uploadPhoto.call(whiteboard, uploadEvents)

    expect(whiteboard.insertPhoto).toHaveBeenCalledWith('https://img/1.png')
    expect(whiteboard.handleImageFailedModeration).not.toHaveBeenCalled()
    expect(socket.emit).toHaveBeenCalledWith('imageUploadSuccess', {
      sessionId: 'session-id',
    })
  })

  it('reports the failures when moderation rejects the image', async () => {
    vi.spyOn(NetworkService, 'uploadSessionImage').mockResolvedValue({
      isClean: false,
      failures: ['nudity'],
    } as Awaited<ReturnType<typeof NetworkService.uploadSessionImage>>)
    const whiteboard = makeWhiteboard()

    const uploadEvents = makeUploadEvents()

    await uploadPhoto.call(whiteboard, uploadEvents)

    expect(whiteboard.handleImageFailedModeration).toHaveBeenCalledWith([
      'nudity',
    ])
    expect(whiteboard.insertPhoto).not.toHaveBeenCalled()
    expect(socket.emit).toHaveBeenCalledWith('imageUploadFailed', {
      sessionId: 'session-id',
      moderationFailures: ['nudity'],
    })
  })

  it('shows the error toast and logs when the upload request fails', async () => {
    const error = networkErrorFromServer(500, { err: 'boom' })
    vi.spyOn(NetworkService, 'uploadSessionImage').mockRejectedValue(error)
    const whiteboard = makeWhiteboard()

    const uploadEvents = makeUploadEvents()

    await uploadPhoto.call(whiteboard, uploadEvents)

    expect(whiteboard.showErrorToast).toHaveBeenCalledOnce()
    expect(uploadEvents.fileSelectionEvent.target.value).toBe('')
    expect(whiteboard.loadingText).toBeNull()
    expect(whiteboard.insertPhoto).not.toHaveBeenCalled()
    expect(socket.emit).toHaveBeenCalledWith('imageUploadFailed', {
      sessionId: 'session-id',
      uploadError: true,
    })
    expect(LoggerService.noticeError).toHaveBeenCalledWith(error, {
      sessionId: 'session-id',
      isZwibserveSession: true,
    })
  })
})
