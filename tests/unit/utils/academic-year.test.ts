import { afterEach, describe, expect, it, vi } from 'vitest'
import { dayjs } from '@/utils/time-utils'
import { getAcademicYear } from '@/utils/academic-year'

describe('getAcademicYear', () => {
  type TestCase = {
    currentDate: Date
    expected: {
      yearStart: number
      yearEnd: number
      asString: string
    }
  }
  const testCases: TestCase[] = [
    // January 2026 is 2025-2026
    {
      currentDate: dayjs().set('year', 2026).set('month', 0).toDate(),
      expected: {
        yearStart: 2025,
        yearEnd: 2026,
        asString: '2025-2026',
      },
    },
    // June 30, 2026 is 2025-2026
    {
      currentDate: dayjs()
        .set('year', 2026)
        .set('month', 5)
        .set('date', 30)
        .toDate(),
      expected: {
        yearStart: 2025,
        yearEnd: 2026,
        asString: '2025-2026',
      },
    },
    // July 1, 2026 is 2026-2027
    {
      currentDate: dayjs()
        .set('year', 2026)
        .set('month', 6)
        .set('date', 1)
        .toDate(),
      expected: {
        yearStart: 2026,
        yearEnd: 2027,
        asString: '2026-2027',
      },
    },
    // November 1, 2026 is 2026-2027
    {
      currentDate: dayjs()
        .set('year', 2026)
        .set('month', 11)
        .set('date', 1)
        .toDate(),
      expected: {
        yearStart: 2026,
        yearEnd: 2027,
        asString: '2026-2027',
      },
    },
  ]

  afterEach(() => {
    vi.useRealTimers().setSystemTime(vi.getRealSystemTime())
  })

  it.each(testCases)(
    'calculates the correct academic year with a June 30 cutoff',
    (testCase) => {
      vi.useFakeTimers().setSystemTime(testCase.currentDate)
      const actual = getAcademicYear()
      expect(actual).toEqual(testCase.expected)
    }
  )
})
