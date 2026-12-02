import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useLiveMediaStore } from '@/stores/live-media'
import { useSessionStore } from '@/stores/session'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'

describe('`live-media` store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    delete (navigator.mediaDevices as any).getDisplayMedia
  })

  it.each`
    blockScreenshare | canCapture | allowed
    ${false}         | ${true}    | ${true}
    ${true}          | ${true}    | ${false}
    ${false}         | ${false}   | ${false}
    ${true}          | ${false}   | ${false}
  `(
    'screenshareAllowed is $allowed when the flag blocks: $blockScreenshare, the browser can capture: $canCapture',
    ({ blockScreenshare, canCapture, allowed }) => {
      if (!canCapture) {
        Object.defineProperty(navigator.mediaDevices, 'getDisplayMedia', {
          value: undefined,
          configurable: true,
        })
      }
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.BLOCK_SCREENSHARE
      ] = blockScreenshare
      expect(useLiveMediaStore().screenshareAllowed).toBe(allowed)
    }
  )

  it('stops the stream only when the infraction names stop reasons', () => {
    const store = useLiveMediaStore()
    const send = vi.fn()
    store.setScreenShareActor({ send })

    store.handleModerationInfraction({ stopStreamImmediatelyReasons: [] })
    expect(send).not.toHaveBeenCalled()

    store.handleModerationInfraction({
      stopStreamImmediatelyReasons: ['email'],
    })
    expect(send).toHaveBeenCalledWith({ type: 'stop_stream' })
  })

  it('clears the partner ban and keeps the actor when the partner is not banned', async () => {
    const addToUser = vi
      .spyOn(useUserStore(), 'addToUser')
      .mockImplementation(() => {})
    const store = useLiveMediaStore()
    const send = vi.fn()
    store.setScreenShareActor({ send })
    store.partnerBannedFromLiveMedia()

    await store.handlePartnerAckLiveMediaBan({ isBanned: false })

    expect(addToUser).toHaveBeenCalledWith({ banType: null })
    expect(store.isPartnerJustBannedFromLiveMedia).toBe(false)
    expect(store.screenShareActor).not.toBeNull()
    expect(store.partnerAckLiveMediaBan).toBe('not_banned')
    expect(send).toHaveBeenCalledWith({ type: 'not_banned' })
  })

  it.each`
    userType       | session                                   | banned
    ${'student'}   | ${{ volunteerBannedFromLiveMedia: true }} | ${true}
    ${'student'}   | ${{ studentBannedFromLiveMedia: true }}   | ${false}
    ${'volunteer'} | ${{ studentBannedFromLiveMedia: true }}   | ${true}
    ${'volunteer'} | ${{ volunteerBannedFromLiveMedia: true }} | ${false}
  `(
    'isPartnerBannedFromLiveMedia is $banned for a $userType with session $session',
    ({ userType, session, banned }) => {
      useUserStore().setUser({ userType })
      useSessionStore().setSession(session)
      expect(Boolean(useLiveMediaStore().isPartnerBannedFromLiveMedia)).toBe(
        banned
      )
    }
  )

  it('follows the user ban type', () => {
    const store = useLiveMediaStore()
    useUserStore().setUser({ banType: null })
    expect(store.isBannedFromLiveMedia).toBe(false)
    useUserStore().setUser({ banType: 'live_media' })
    expect(store.isBannedFromLiveMedia).toBe(true)
  })
})
