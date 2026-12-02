export const STATUS = {
  SUBMITTED: 'submitted',
  REJECTED: 'rejected',
  APPROVED: 'approved',
} as const

export const REFERENCE_STATUS = {
  UNSENT: 'unsent',
  SENT: 'sent',
  SUBMITTED: STATUS.SUBMITTED,
  REJECTED: STATUS.REJECTED,
  APPROVED: STATUS.APPROVED,
} as const

export const USER_BAN_TYPES = {
  COMPLETE: 'complete',
  SHADOW: 'shadow',
  LIVE_MEDIA: 'live_media',
} as const
