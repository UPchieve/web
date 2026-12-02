import { describe, it, expect, vi, beforeEach } from 'vitest'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import {
  resolveNthsRoute,
  loadNTHSData,
  nthsDestination,
  redirectBlockedApplicant,
} from '@/views/NTHS/nths-route-helpers'
import LoggerService from '@/services/LoggerService'
import { useNthsStore } from '@/stores/nths'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { hoursInMs } from '@/utils/time-utils'
import type { NTHSCandidateApplicationStatus } from '@/services/NTHSGroupService'
import { nthsGroup, type NTHSGroupInStore } from '../../fixtures/nths'

vi.mock('@/services/LoggerService', () => ({
  default: { noticeError: vi.fn() },
}))

vi.mock('@/services/AnalyticsService')

type StoreShape = {
  groups?: readonly NTHSGroupInStore[]
  status?: NTHSCandidateApplicationStatus
  applicationPageOn?: boolean
  canApply?: boolean
  reasons?: string[]
  expiresAt?: string | null
}

// Seeds only the fields nthsDestination reads, so a change to any of them is
// visible here.
function seedStores({
  groups = [],
  status,
  applicationPageOn = true,
  canApply = true,
  reasons = [],
  expiresAt = null,
}: StoreShape) {
  const nths = useNthsStore()
  nths.NTHSGroups = [...groups]
  nths.NTHSCandidateApplicationStatus = status
  nths.canApplyForNTHSPresident = canApply
  nths.approvalExpiresAt = expiresAt
  nths.NTHSApplicationIneligibilityReasons = reasons
  vi.spyOn(nths, 'fetchNthsData').mockResolvedValue([])
  useFeatureFlagsStore().toggleFlags[
    POSTHOG_FEATURE_FLAGS.NTHS_APPLICATION_PAGE
  ] = applicationPageOn
}

function destinationFor(shape: StoreShape) {
  seedStores(shape)
  return nthsDestination()
}

function resolveFor(
  shape: StoreShape,
  ...args: Parameters<typeof resolveNthsRoute>
) {
  seedStores(shape)
  return resolveNthsRoute(...args)
}

describe('nthsDestination', () => {
  it('sends a chapter member to their chapter', () => {
    expect(destinationFor({ groups: [nthsGroup()], canApply: true })).toBe(
      'group'
    )
  })

  // Membership outranks everything, otherwise a president who created a chapter
  // would keep being offered the create page.
  it('keeps a chapter member there even with an approved application', () => {
    expect(destinationFor({ groups: [nthsGroup()], status: 'approved' })).toBe(
      'group'
    )
  })

  it('sends an approved applicant to create a chapter', () => {
    expect(destinationFor({ status: 'approved' })).toBe('create')
  })

  // POST /nths-groups/new allows an approved application regardless of the
  // flag, so hiding the create page behind it would strand a president who was
  // already told they were approved.
  it('sends an approved applicant to create even with the page flagged off', () => {
    expect(
      destinationFor({ status: 'approved', applicationPageOn: false })
    ).toBe('create')
  })

  const HOUR = hoursInMs(1)
  it.each<[NTHSCandidateApplicationStatus, number, string]>([
    ['approved', HOUR, 'create'],
    ['approved', -HOUR, 'expired'],
    ['applied', -HOUR, 'pending'],
  ])(
    'routes %s with an expiry %ims from now to %s',
    (status, offset, expected) => {
      const expiresAt = new Date(Date.now() + offset).toISOString()
      expect(destinationFor({ status, expiresAt })).toBe(expected)
    }
  )

  it('sends someone under review to the pending page', () => {
    expect(destinationFor({ status: 'applied' })).toBe('pending')
  })

  // Eligibility is the server's call and the frontend does not re-derive it from
  // the application status. Any previous application blocks today, and staff
  // reopen the door by hand, so a status the store still holds cannot be allowed
  // to override the answer.
  it('takes the server answer as final rather than reading the status', () => {
    expect(destinationFor({ status: 'denied' })).toBe('apply')
  })

  it('sends a first-time eligible coach to apply', () => {
    expect(destinationFor({ status: undefined })).toBe('apply')
  })

  // fetchNthsData writes the status and the eligibility in two separate
  // requests, so the store can briefly hold a fresh 'applied' and a stale
  // eligible. Status wins, or the sidebar would offer apply and pending at once.
  it('prefers the application status over a stale eligibility', () => {
    expect(destinationFor({ status: 'applied', canApply: true })).toBe(
      'pending'
    )
    expect(destinationFor({ status: 'approved', canApply: true })).toBe(
      'create'
    )
  })

  it('has no destination for a coach the server says is ineligible', () => {
    expect(
      destinationFor({ status: undefined, canApply: false })
    ).toBeUndefined()
  })

  // The flag reads false whenever PostHog has not answered, so gating pending
  // would drop an applicant's only link to their application status.
  it('sends someone under review to the pending page with the page flagged off', () => {
    expect(
      destinationFor({ status: 'applied', applicationPageOn: false })
    ).toBe('pending')
  })

  it.each<NTHSCandidateApplicationStatus | undefined>(['denied', undefined])(
    'has no destination while the application page is flagged off (%s)',
    (status) => {
      expect(
        destinationFor({ status, applicationPageOn: false })
      ).toBeUndefined()
    }
  )
})

describe('loadNTHSData', () => {
  it('fetches when the store holds no chapter', async () => {
    seedStores({ groups: [] })
    await loadNTHSData()
    expect(useNthsStore().fetchNthsData).toHaveBeenCalled()
  })

  // Membership is the top destination, so there is nothing a refetch could
  // change about the answer.
  it('skips the fetch once a chapter is in the store', async () => {
    seedStores({ groups: [nthsGroup()] })
    await loadNTHSData()
    expect(useNthsStore().fetchNthsData).not.toHaveBeenCalled()
  })

  // Rejecting here would reject the route guard and cancel the navigation, so
  // a sick eligibility endpoint would make every NTHS route unreachable.
  it('reports a failed fetch instead of rejecting the guard', async () => {
    seedStores({ groups: [] })
    const boom = new Error('network down')
    vi.mocked(useNthsStore().fetchNthsData).mockRejectedValue(boom)

    await expect(loadNTHSData()).resolves.toBe(false)
    expect(LoggerService.noticeError).toHaveBeenCalledWith(
      boom,
      'Could not load NTHS data for routing'
    )
  })
})

describe('redirectBlockedApplicant', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('reports the server reasons and the route that was refused', () => {
    seedStores({ canApply: false, reasons: ['banned'] })
    const redirect = redirectBlockedApplicant('/groups/apply')

    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.NTHS_APPLICATION_BLOCKED,
      { reasons: ['banned'], attemptedRoute: '/groups/apply' }
    )
    expect(redirect).toBe('/dashboard')
  })
})

describe('resolveNthsRoute', () => {
  const attempted = (path: string) => ({ path, query: {}, hash: '' })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  // The destination each route claims, mirrored from router.ts. A route wired to
  // the wrong one would redirect people away from the page they belong on, and
  // nothing else in the suite would notice.
  const ROUTES = [
    ['/groups/apply', 'apply'],
    ['/groups/apply/form', 'apply'],
    ['/groups/application-pending', 'pending'],
    ['/groups/application-expired', 'expired'],
    ['/groups/create', 'create'],
    ['/groups', 'group'],
  ] as const

  const STORE_FOR = {
    apply: { status: undefined },
    pending: { status: 'applied' },
    create: { status: 'approved' },
    expired: {
      status: 'approved',
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    },
    group: { groups: [nthsGroup()] },
  } as const

  it.each(ROUTES)(
    'lets %s through for someone who belongs there',
    async (path, destination) => {
      await expect(
        resolveFor(STORE_FOR[destination], destination, attempted(path))
      ).resolves.toBeUndefined()
    }
  )

  it.each(ROUTES)(
    'redirects %s to where the coach does belong',
    async (path, destination) => {
      const elsewhere = destination === 'apply' ? 'pending' : 'apply'
      await expect(
        resolveFor(STORE_FOR[elsewhere], destination, attempted(path))
      ).resolves.toBe(
        elsewhere === 'apply' ? '/groups/apply' : '/groups/application-pending'
      )
    }
  )

  it('lets the pending route through with the application page flagged off', async () => {
    await expect(
      resolveFor(
        { status: 'applied', applicationPageOn: false },
        'pending',
        attempted('/groups/application-pending')
      )
    ).resolves.toBeUndefined()
  })

  it('sends a coach with no NTHS destination to the dashboard', async () => {
    await expect(
      resolveFor(
        { canApply: false, reasons: ['banned'] },
        'apply',
        attempted('/groups/apply')
      )
    ).resolves.toBe('/dashboard')
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
      EVENTS.NTHS_APPLICATION_BLOCKED,
      { reasons: ['banned'], attemptedRoute: '/groups/apply' }
    )
  })

  // A failed load leaves the store at its defaults, which read exactly like an
  // ineligible coach. Capturing that would put outage traffic in the funnel.
  it('does not report a failed load as a business-rule block', async () => {
    seedStores({ canApply: false, reasons: [] })
    vi.mocked(useNthsStore().fetchNthsData).mockRejectedValue(new Error('down'))

    await resolveNthsRoute('apply', attempted('/groups/apply'))
    expect(AnalyticsService.captureEvent).not.toHaveBeenCalledWith(
      EVENTS.NTHS_APPLICATION_BLOCKED,
      expect.anything()
    )
  })

  it('keeps a coach on the page they asked for when the load fails', async () => {
    seedStores({ canApply: false })
    vi.mocked(useNthsStore().fetchNthsData).mockRejectedValue(new Error('down'))

    await expect(
      resolveNthsRoute('apply', {
        path: '/groups/apply/form%20x',
        query: { x: '1' },
        hash: '#top',
      })
    ).resolves.toEqual({
      name: 'NTHSLoadFailed',
      params: { attempted: ['apply', 'form x'] },
      query: { x: '1' },
      hash: '#top',
    })
  })

  it('loads before deciding, so a cold store does not send everyone away', async () => {
    seedStores({ canApply: false })
    vi.mocked(useNthsStore().fetchNthsData).mockImplementation(async () => {
      useNthsStore().canApplyForNTHSPresident = true
      return []
    })
    await expect(
      resolveNthsRoute('apply', attempted('/groups/apply'))
    ).resolves.toBeUndefined()
  })
})
