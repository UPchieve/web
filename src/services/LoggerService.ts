import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import { isSocketDisconnectError } from '@/utils/custom-error-handlers'

const newrelic = window.newrelic

function withCause(err: unknown, customData: unknown): unknown {
  if (!(err instanceof Error) || err.cause === undefined) return customData
  const cause =
    err.cause instanceof Error ? err.cause.message : String(err.cause)
  const isPlainObject =
    typeof customData === 'object' &&
    customData !== null &&
    !Array.isArray(customData)
  if (isPlainObject) return { ...customData, cause }
  return customData === undefined ? { cause } : { context: customData, cause }
}

export default class LoggerService {
  static init() {
    if (!newrelic) return

    newrelic.setErrorHandler(function (err: Error) {
      if (isNavigationFailure(err, NavigationFailureType.cancelled)) {
        return {
          group:
            'NavigationFailure: Navigation cancelled with a new navigation.',
        }
      } else if (isNavigationFailure(err, NavigationFailureType.duplicated)) {
        return {
          group:
            'NavigationDuplicated: Avoided redundant navigation to current location.',
        }
      } else if (isSocketDisconnectError(err)) {
        return {
          group: 'SocketError: Socket.io connection for user disconnected.',
        }
      } else {
        return false
      }
    })
  }

  static identify(userId: string) {
    if (newrelic) {
      newrelic.setUserId(userId)
    }
  }

  static log(message: string, customData?: object) {
    if (newrelic) {
      newrelic.log(message, { customAttributes: customData, level: 'info' })
    } else {
      // eslint-disable-next-line no-console
      console.log(message, customData)
    }
  }

  static info(message: string, customData?: object) {
    if (newrelic) {
      newrelic.log(message, { customAttributes: customData, level: 'info' })
    } else {
      // eslint-disable-next-line no-console
      console.info(message, customData)
    }
  }

  static noticeError(err: unknown, customData?: unknown) {
    if (newrelic) {
      const attributes = withCause(err, customData)
      newrelic.noticeError(err, attributes)
      newrelic.log(err, { customAttributes: attributes, level: 'error' })
    } else {
      // eslint-disable-next-line no-console
      console.error(err, customData)
    }
  }

  static reset() {
    if (newrelic) {
      newrelic.setUserId(null)
    }
  }
}
