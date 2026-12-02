declare interface Window {
  Zwibbler?: import('@/types/zwibbler').ZwibblerGlobal
  grecaptcha: {
    ready: (callback: () => void) => void
    execute: (siteKey: string, options: { action: string }) => Promise<string>
  }
  gtag?: (
    command: 'event',
    eventName: string,
    params?: Record<string, unknown>
  ) => void
  MathJax?: {
    typesetClear?: (elements?: (string | HTMLElement)[]) => void
    typesetPromise?: (
      elements?: (string | HTMLElement | null)[]
    ) => Promise<void>
  }
  newrelic?: {
    setErrorHandler: (
      handler: (err: Error) => { group: string } | false
    ) => void
    setUserId: (userId: string | null) => void
    log: (
      message: unknown,
      options: { customAttributes?: unknown; level: 'info' | 'error' }
    ) => void
    noticeError: (err: unknown, customAttributes?: unknown) => void
  }
}
