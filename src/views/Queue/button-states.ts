import type { QueueState } from '@/stores/session-offer'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { useSessionOfferStore } from '@/stores/session-offer'

export type ButtonAction = 'join queue' | 'leave queue' | 'none'
export type ButtonState = {
  // null while a join or leave request is in flight
  action: ButtonAction | null
  text: string
  handler?: () => Promise<void>
  // a join or leave request failed; the button offers to try it again
  isFailed: boolean
}

async function joinQueue() {
  AnalyticsService.captureEvent(EVENTS.CLICKED_JOINED_QUEUE)
  await useSessionOfferStore().joinQueue()
}

async function leaveQueue() {
  AnalyticsService.captureEvent(EVENTS.CLICKED_LEAVE_QUEUE)
  await useSessionOfferStore().leaveQueue()
}

export const BUTTON_STATES: Record<QueueState, ButtonState> = {
  'not in queue': {
    action: 'join queue',
    text: 'Join queue',
    isFailed: false,
    handler: joinQueue,
  },
  joining: {
    action: null,
    text: 'Joining',
    isFailed: false,
  },
  joined: {
    action: 'leave queue',
    text: 'Leave queue',
    isFailed: false,
    handler: leaveQueue,
  },
  leaving: {
    action: null,
    text: 'Leaving',
    isFailed: false,
  },
  'join failed': {
    action: 'join queue',
    text: 'Try again',
    isFailed: true,
    handler: joinQueue,
  },
  'leave failed': {
    action: 'leave queue',
    text: 'Try again',
    isFailed: true,
    handler: leaveQueue,
  },
  disabled: {
    action: null,
    text: 'Unavailable during session',
    isFailed: false,
  },
}
