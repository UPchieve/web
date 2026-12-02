import type { Page } from '@playwright/test'
import { highLinePort, subwayPort } from './ports'

const FIRST_PARTY = new RegExp(`localhost:(${subwayPort}|${highLinePort})`)
const BLOCKED_OR_FAILED =
  /Content Security Policy|Content-Security-Policy|Refused to (connect|load)|Failed to load resource/

// Vue logs a throwing computed or render function to the console and keeps
// the route mounted, so a URL or banner check alone misses a broken store read.
export const collectPageErrors = (page: Page) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Only Chromium logs failed requests to the console, so API failures are
  // read from responses to cover every browser project.
  page.on('response', (response) => {
    if (
      response.status() >= 400 &&
      response.url().includes(`:${subwayPort}/`)
    ) {
      errors.push(`${response.status()} ${response.url()}`)
    }
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (
      BLOCKED_OR_FAILED.test(text) &&
      !(text.includes('Refused') && FIRST_PARTY.test(text))
    )
      return
    errors.push(text)
  })
  return errors
}
