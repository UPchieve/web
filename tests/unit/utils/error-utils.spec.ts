import { describe, expect, test } from 'vitest'
import { getResponseError } from '@/utils/error-utils'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

describe('getResponseError', () => {
  test.each([
    [
      'a NetworkError with a server err',
      networkErrorFromServer(422, { err: 'Nope' }),
      'Nope',
    ],
    ['a NetworkError without a body', networkFailure(), undefined],
    [
      'a NetworkError whose body has no err',
      networkErrorFromServer(500, { code: 'x' }),
      undefined,
    ],
    ['a plain Error', new Error('x'), undefined],
    ['undefined', undefined, undefined],
  ])('reads %s', (_name, err, expected) => {
    expect(getResponseError(err)).toBe(expected)
  })
})
