import router from '@/router'
import { sameOriginUrl } from '@/utils/router-utils'
import { describe, expect, it } from 'vitest'

describe('sameOriginUrl', () => {
  it.each([
    '/volunteer-hours?tab=1',
    '//evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    '/\t/evil.com',
    'https://evil.com',
    '//[',
  ])('keeps %j on this origin', (path) => {
    expect(new URL(sameOriginUrl(router, path)).origin).toBe(
      window.location.origin
    )
  })
})
