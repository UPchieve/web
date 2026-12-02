import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/config', () => ({
  default: { zwibblerUrl: 'https://example.test/zwibbler.js' },
}))

function zwibblerScripts() {
  return document.head.querySelectorAll('script[src$="zwibbler.js"]')
}

describe('loadZwibblerScript', () => {
  beforeEach(() => {
    vi.resetModules()
    document.head.innerHTML = ''
    delete window.Zwibbler
  })

  it('appends one script for concurrent calls and resolves on load', async () => {
    const { loadZwibblerScript } = await import('@/utils/third-party-loader')
    const first = loadZwibblerScript()
    const second = loadZwibblerScript()

    expect(zwibblerScripts()).toHaveLength(1)
    window.Zwibbler = { create: vi.fn() }
    zwibblerScripts()[0].dispatchEvent(new Event('load'))
    await expect(Promise.all([first, second])).resolves.toEqual([
      undefined,
      undefined,
    ])
  })

  it('rejects when the script loads without defining Zwibbler', async () => {
    const { loadZwibblerScript } = await import('@/utils/third-party-loader')
    const failure = loadZwibblerScript()
    zwibblerScripts()[0].dispatchEvent(new Event('load'))
    await expect(failure).rejects.toThrow()
  })

  it('rejects on error and appends a fresh script on the next call', async () => {
    const { loadZwibblerScript } = await import('@/utils/third-party-loader')
    const failure = loadZwibblerScript().catch((err) => err)
    zwibblerScripts()[0].dispatchEvent(new Event('error'))
    expect(await failure).toBeInstanceOf(Error)

    loadZwibblerScript().catch(() => {})
    expect(zwibblerScripts()).toHaveLength(2)
  })
})
