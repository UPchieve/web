import { toPublicProfileInfoShared } from '@/utils/build-share-info-message'
import { describe, expect, it } from 'vitest'

const COACH = {
  occupations: ['Working full-time'],
  numSessionsTutored: 12,
  numStudentsTutored: 7,
  totalHoursTutored: 9.5,
}

describe('toPublicProfileInfoShared', () => {
  it('includes only the fields the coach chose to share', () => {
    expect(
      toPublicProfileInfoShared(COACH, ['occupation', 'numStudentsHelped'])
    ).toEqual({ occupation: ['Working full-time'], numStudentsHelped: 7 })
  })
})
