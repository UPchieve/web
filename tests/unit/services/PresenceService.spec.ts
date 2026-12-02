import { afterEach, describe, expect, it, vi } from 'vitest'
import { trackPassivity } from '@/services/PresenceService'

describe('trackPassivity', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it('sends the passive ping as a keepalive request with cookies', async () => {
    sessionStorage.setItem('clientUUID', 'client-1')
    const fetchSpy = vi
      .spyOn(window, 'fetch')
      .mockImplementation(async () => new Response(null, { status: 200 }))

    await trackPassivity()

    const request = fetchSpy.mock.calls[0][0] as Request
    expect(request).toBeInstanceOf(Request)
    expect(new URL(request.url).pathname).toMatch(
      /\/api\/user\/track-presence\/passive$/
    )
    expect(request.keepalive).toBe(true)
    expect(request.credentials).toBe('include')
    expect(await request.json()).toEqual({ clientUUID: 'client-1' })
  })

  it('sends nothing when the tab has no client id', async () => {
    const fetchSpy = vi.spyOn(window, 'fetch')

    await trackPassivity()

    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
