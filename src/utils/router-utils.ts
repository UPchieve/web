import type { Router } from 'vue-router'

export function getQueryString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// router.resolve('//evil.com').href is still '//evil.com', which a browser reads
// as another host; the origin prefix keeps every path on this site
export function sameOriginUrl(router: Router, path: string): string {
  return window.location.origin + router.resolve(path).href
}
