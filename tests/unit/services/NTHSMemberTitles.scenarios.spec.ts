import { describe, expect, it } from 'vitest'
import type { NTHSTitle } from '@/services/NTHSGroupService'
import type { NTHSChapterRosterMemberPublic } from '@upchieve/api-contracts/nths-groups'
import {
  displayTitle,
  presidencyChoiceLabel,
  roleTagLabel,
} from '@/services/NTHSRosterService'
import { member } from '../fixtures/nths'

let nextId = 0
function titled(
  title: NTHSTitle | null,
  overrides: Partial<NTHSChapterRosterMemberPublic> = {}
): NTHSChapterRosterMemberPublic {
  nextId += 1
  return member({
    userId: `member-${nextId}`,
    roleName: title === null ? 'member' : 'admin',
    title,
    ...overrides,
  })
}

describe('displayTitle', () => {
  it.each([
    ['one current president', ['President', null], ['President', undefined]],
    [
      'two current presidents',
      ['President', 'President'],
      ['Co-President', 'Co-President'],
    ],
    [
      'a president and a vice president',
      ['President', 'Vice President'],
      ['President', 'Vice President'],
    ],
  ] as const)('with %s', (_label, titles, expected) => {
    const roster = titles.map((title) => titled(title))
    expect(roster.map((m) => displayTitle(m, roster))).toEqual(expected)
  })

  it('shows the remaining co-president as President once the other closes their account', () => {
    const remaining = titled('President')
    const roster = [remaining, titled('President', { accountClosed: true })]
    expect(displayTitle(remaining, roster)).toBe('President')
  })
})

describe('presidencyChoiceLabel', () => {
  it.each([
    ['nobody holds it', [titled(null), titled('Vice President')]],
    [
      'only a closed account holds it',
      [titled(null), titled('President', { accountClosed: true })],
    ],
  ])('offers President when %s', (_label, roster) => {
    expect(presidencyChoiceLabel(roster, roster[0].userId)).toBe('President')
  })

  it('offers Co-President when someone else is the current president', () => {
    const editing = titled(null, { roleName: 'admin' })
    const roster = [titled('President'), editing]
    expect(presidencyChoiceLabel(roster, editing.userId)).toBe('Co-President')
  })

  it('offers President to the sole president editing their own title', () => {
    const president = titled('President')
    const roster = [president, titled(null)]
    expect(presidencyChoiceLabel(roster, president.userId)).toBe('President')
  })
})

describe('roleTagLabel', () => {
  it.each([
    ['an untitled admin', 'Admin', titled(null, { roleName: 'admin' })],
    ['an untitled plain member', undefined, titled(null)],
    [
      'a plain member on the executive board',
      'Executive Board Member',
      titled('Executive Board Member', { roleName: 'member' }),
    ],
    ['a lone president', 'President', titled('President')],
  ])('badges %s: %s', (_label, expected, subject) => {
    const roster = [subject, titled(null)]
    expect(roleTagLabel(subject, roster)).toBe(expected)
  })
})
