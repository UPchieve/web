import { describe, expect, test } from 'vitest'
import { plural } from '@/utils/plural'

describe('plural', () => {
  test.each([
    [1, ['session'], 'session'],
    ['1', ['session'], 'session'],
    [0, ['session'], 'sessions'],
    [2, ['session'], 'sessions'],
    [21, ['session'], 'sessions'],
    [1.5, ['session'], 'sessions'],
    ['1.5', ['session'], 'sessions'],
    ['<0.1', ['hour'], 'hours'],
    [1, ['is', 'are'], 'is'],
    [2, ['is', 'are'], 'are'],
  ])('count %j with %j returns %s', (count, words, expected) => {
    const [one, other] = words
    expect(plural(count, one, other)).toBe(expected)
  })
})
