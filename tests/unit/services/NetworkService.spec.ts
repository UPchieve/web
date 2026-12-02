import { describe, it, expect, vi, afterEach } from 'vitest'
import type { AxiosAdapter } from 'axios'
import NetworkService, {
  axiosInstance,
  NetworkError,
  httpPatch,
  httpPostKeepAlive,
  toNetworkError,
} from '@/services/NetworkService'
import {
  axiosErrorWithBody,
  axiosNetworkFailure,
  networkErrorFromServer,
} from '../helpers/network-error'

describe('NetworkService._axiosErrorHandler', () => {
  it('copies the server error code onto the thrown NetworkError', () => {
    const err = axiosErrorWithBody(422, {
      clientMessage: 'This session has ended.',
      code: 'SESSION_ENDED',
    })

    expect(() => NetworkService._axiosErrorHandler(err)).toThrowError(
      expect.objectContaining({ code: 'SESSION_ENDED' })
    )
  })
})

const buffer = new ArrayBuffer(8)
const errorCases = [
  {
    name: '{err}',
    error: axiosErrorWithBody(422, { err: 'bad input' }),
    expected: {
      message: 'bad input',
      status: 422,
      serverMessage: 'bad input',
      clientMessage: undefined,
      clientTitle: undefined,
      code: undefined,
      responseData: { err: 'bad input' },
    },
  },
  {
    name: '{clientMessage, err}',
    error: axiosErrorWithBody(422, { clientMessage: 'Nice', err: 'raw' }),
    expected: {
      message: 'Nice',
      status: 422,
      serverMessage: 'Nice',
      clientMessage: 'Nice',
      clientTitle: undefined,
      code: undefined,
      responseData: { clientMessage: 'Nice', err: 'raw' },
    },
  },
  {
    name: '{clientMessage, clientTitle, code}',
    error: axiosErrorWithBody(403, {
      clientMessage: 'Nope',
      clientTitle: 'Title',
      code: 'CODE',
    }),
    expected: {
      message: 'Nope',
      status: 403,
      serverMessage: 'Nope',
      clientMessage: 'Nope',
      clientTitle: 'Title',
      code: 'CODE',
      responseData: {
        clientMessage: 'Nope',
        clientTitle: 'Title',
        code: 'CODE',
      },
    },
  },
  {
    name: 'an HTML string',
    error: axiosErrorWithBody(502, '<html>Bad gateway</html>'),
    expected: {
      message: 'Request failed with status code 502',
      status: 502,
      serverMessage: undefined,
      clientMessage: undefined,
      clientTitle: undefined,
      code: undefined,
      responseData: '<html>Bad gateway</html>',
    },
  },
  {
    name: 'an ArrayBuffer',
    error: axiosErrorWithBody(422, buffer),
    expected: {
      message: 'Request failed with status code 422',
      status: 422,
      serverMessage: undefined,
      clientMessage: undefined,
      clientTitle: undefined,
      code: undefined,
      responseData: buffer,
    },
  },
  {
    name: 'no response',
    error: axiosNetworkFailure(),
    expected: {
      message: 'Network Error',
      status: undefined,
      serverMessage: undefined,
      clientMessage: undefined,
      clientTitle: undefined,
      code: undefined,
      responseData: undefined,
    },
  },
]

function caught(fn: () => unknown): NetworkError {
  try {
    fn()
  } catch (e) {
    if (e instanceof NetworkError) return e
    throw e
  }
  throw new Error('expected the function to throw')
}

function pick<T extends object, K extends keyof T>(obj: T, keys: readonly K[]) {
  return Object.fromEntries(keys.map((k) => [k, obj[k]]))
}

describe('toNetworkError', () => {
  it.each(errorCases)('maps $name', ({ error, expected }) => {
    const result = toNetworkError(error)
    expect(result).toBeInstanceOf(NetworkError)
    expect(result).toMatchObject(expected)
  })

  it('keeps the same ArrayBuffer as responseData', () => {
    const error = axiosErrorWithBody(422, buffer)
    expect(toNetworkError(error).responseData).toBe(buffer)
  })

  it('leaves the server body out of JSON.stringify', () => {
    const json = JSON.stringify(
      networkErrorFromServer(422, { err: 'x', secret: 'y' })
    )
    expect(json).not.toContain('secret')
  })

  it('passes a NetworkError through unchanged', () => {
    const original = new NetworkError('x')
    expect(toNetworkError(original)).toBe(original)
  })

  it('gives Unknown error for a non-Error value', () => {
    expect(toNetworkError('boom').message).toBe('Unknown error')
  })

  it.each(errorCases)(
    'agrees with _axiosErrorHandler on $name',
    ({ error }) => {
      const fields = [
        'message',
        'status',
        'serverMessage',
        'clientMessage',
        'clientTitle',
        'code',
      ] as const
      const viaHandler = caught(() => NetworkService._axiosErrorHandler(error))
      const viaHelper = toNetworkError(error)
      expect(pick(viaHelper, fields)).toEqual(pick(viaHandler, fields))
    }
  )
})

describe('httpPatch', () => {
  function adapterReturning(
    status: number,
    data: unknown
  ): { adapter: AxiosAdapter; calls: { method?: string; data?: unknown }[] } {
    const calls: { method?: string; data?: unknown }[] = []
    const adapter: AxiosAdapter = async (config) => {
      calls.push({ method: config.method, data: config.data })
      if (status >= 400) throw axiosErrorWithBody(status, data)
      return { status, statusText: '', data, headers: {}, config }
    }
    return { adapter, calls }
  }

  it('sends a PATCH and returns the body', async () => {
    const { adapter, calls } = adapterReturning(200, { ok: true })
    const result = await httpPatch('/x', { a: 1 }, { adapter })
    expect(result).toEqual({ ok: true })
    expect(calls[0].method).toBe('patch')
    expect(JSON.parse(calls[0].data as string)).toEqual({ a: 1 })
  })

  it('rejects a 422 as a NetworkError', async () => {
    const { adapter } = adapterReturning(422, { err: 'bad' })
    await expect(httpPatch('/x', {}, { adapter })).rejects.toMatchObject({
      name: 'NetworkError',
      status: 422,
      serverMessage: 'bad',
      responseData: { err: 'bad' },
    })
  })
})

describe('httpPostKeepAlive', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    delete axiosInstance.defaults.headers.common['X-CSRF-TOKEN']
  })

  function spyFetch(status: number, body: unknown) {
    return vi.spyOn(window, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'Content-Type': 'application/json' },
        })
    )
  }

  it('posts with keepalive, credentials and the CSRF header', async () => {
    axiosInstance.defaults.headers.common['X-CSRF-TOKEN'] = 'csrf-123'
    const fetchSpy = spyFetch(200, { ok: true })
    const result = await httpPostKeepAlive('/api/x', { a: 1 })
    expect(result).toEqual({ ok: true })
    const [input, init] = fetchSpy.mock.calls[0]
    expect(input).toBeInstanceOf(Request)
    expect(init).toMatchObject({ credentials: 'include', keepalive: true })
    expect((input as Request).headers.get('X-CSRF-TOKEN')).toBe('csrf-123')
  })

  it('rejects a 422 as a NetworkError', async () => {
    spyFetch(422, { err: 'bad' })
    await expect(httpPostKeepAlive('/api/x', {})).rejects.toMatchObject({
      name: 'NetworkError',
      status: 422,
      serverMessage: 'bad',
    })
  })
})
