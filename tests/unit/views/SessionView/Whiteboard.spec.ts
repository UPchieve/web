import { describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import Whiteboard from '@/views/SessionView/Whiteboard.vue'
import LoggerService from '@/services/LoggerService'
import { loadZwibblerScript } from '@/utils/third-party-loader'

vi.mock('@/utils/third-party-loader', () => ({
  loadZwibblerScript: vi.fn(),
}))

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
