import router from '@/router'
import { isAppPath, sameOriginUrl } from '@/utils/router-utils'
import { describe, expect, it } from 'vitest'

describe('isAppPath', () => {
  it.each([
    { link: '/groups/resources', expected: true },
    { link: '//evil.example', expected: false },
    { link: '/\\evil.example', expected: false },
    { link: '/\n/evil.example', expected: false },
    { link: 'https://nationaltutor.org', expected: false },
  ])('$link: $expected', ({ link, expected }) => {
    expect(isAppPath(link)).toBe(expected)
  })
})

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
