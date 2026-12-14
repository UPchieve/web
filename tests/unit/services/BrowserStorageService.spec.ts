import { describe, it, expect, afterEach, vi } from 'vitest'
import type { NTHSApplicationDraft } from '@/services/NTHSApplicationService'
import {
  clearNTHSApplicationDraft,
  getForUser,
  getNTHSApplicationDraft,
  hasDismissedNTHSRenewalHandoff,
  setForUser,
  setNTHSApplicationDraft,
} from '@/services/BrowserStorageService'

const DRAFT: NTHSApplicationDraft = {
  schoolId: 'school-1',
  schoolName: 'Riverside High',
  cannotFindSchool: false,
  unlistedSchool: {
    name: '',
    city: '',
    country: '',
    state: '',
    region: '',
    website: '',
  },
  gradeLevel: '10th grade',
  heardAbout: '',
  responses: {},
}

describe('NTHS application draft storage', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('reads back what was saved for the same user', () => {
    setNTHSApplicationDraft('user-1', DRAFT)

    expect(getNTHSApplicationDraft('user-1')).toEqual(DRAFT)
  })

  it('never shows one user the draft another user saved', () => {
    setNTHSApplicationDraft('user-1', DRAFT)

    expect(getNTHSApplicationDraft('user-2')).toBeUndefined()
    expect(getNTHSApplicationDraft(undefined)).toBeUndefined()
  })

  it('saves nothing without a signed-in user', () => {
    setNTHSApplicationDraft(undefined, DRAFT)

    expect(localStorage.length).toBe(0)
  })

  it('removes only that user’s draft on clear', () => {
    setNTHSApplicationDraft('user-1', DRAFT)
    setNTHSApplicationDraft('user-2', DRAFT)

    clearNTHSApplicationDraft('user-1')

    expect(getNTHSApplicationDraft('user-1')).toBeUndefined()
    expect(getNTHSApplicationDraft('user-2')).toEqual(DRAFT)
  })

  it('reads a corrupt draft as no draft', () => {
    setNTHSApplicationDraft('user-1', DRAFT)
    localStorage.setItem(localStorage.key(0)!, '{not json')

    expect(getNTHSApplicationDraft('user-1')).toBeUndefined()
  })

  it.each(['getItem', 'setItem', 'removeItem'] as const)(
    'carries on when storage %s throws',
    (method) => {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError')
      })

      expect(() => {
        setNTHSApplicationDraft('user-1', DRAFT)
        getNTHSApplicationDraft('user-1')
        clearNTHSApplicationDraft('user-1')
      }).not.toThrow()
    }
  )
})

describe('per-user storage', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('stores JSON under the key suffixed with the user id', () => {
    setForUser('prefs', 'user-1', { view: 'grid' })

    expect(localStorage.getItem('prefs_user-1')).toBe('{"view":"grid"}')
    expect(getForUser('prefs', 'user-1')).toEqual({ view: 'grid' })
  })

  it('stores and reads nothing without a user id', () => {
    localStorage.setItem('prefs_anonymous', '"shared"')

    setForUser('prefs', undefined, 'value')

    expect(localStorage.length).toBe(1)
    expect(getForUser('prefs', undefined)).toBeUndefined()
  })

  it('reads NTHS values saved under the keys already in users’ browsers', () => {
    localStorage.setItem('nths-application-draft_user-1', JSON.stringify(DRAFT))
    localStorage.setItem(
      'nths-renewal-handoff-dismissed-group-1-2026-27_user-1',
      'true'
    )

    expect(getNTHSApplicationDraft('user-1')).toEqual(DRAFT)
    expect(hasDismissedNTHSRenewalHandoff('user-1', 'group-1', '2026-27')).toBe(
      true
    )
  })
})
