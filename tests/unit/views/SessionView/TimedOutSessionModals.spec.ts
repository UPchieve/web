import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UnmatchedModal from '@/views/SessionView/UnmatchedModal.vue'
import TroubleMatchingModal from '@/views/SessionView/TroubleMatchingModal.vue'
import ButtonTemplate from '@/components/ButtonTemplate.vue'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import SessionService from '@/services/SessionService'
import { EVENTS } from '@/consts'
import { useAppStore } from '@/stores/app'

const wrappers: VueWrapper[] = []

function mountTracked(...args: Parameters<typeof mount>) {
  const wrapper = mount(...args)
  wrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
})

describe.each([
  {
    name: 'UnmatchedModal',
    component: UnmatchedModal,
    endText: 'Back to dashboard',
    timeout: 45,
    event: EVENTS.SESSION_TIMED_OUT_45_MINS,
  },
  {
    name: 'TroubleMatchingModal',
    component: TroubleMatchingModal,
    endText: 'End Session',
    timeout: 15,
    event: EVENTS.SESSION_TIMED_OUT_15_MINS,
  },
])('$name', ({ component, endText, timeout, event }) => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'timedOutSession').mockResolvedValue(
      undefined as never
    )
    vi.spyOn(AnalyticsService, 'captureEvent').mockResolvedValue(
      undefined as never
    )
    vi.spyOn(SessionService, 'endAndExitSession').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  const props = { sessionId: 'session-1', closeModal: vi.fn() }

  it('times the session out, records the event and exits when ended', async () => {
    const wrapper = mountTracked(component, { props })
    const endButton = wrapper
      .findAllComponents(ButtonTemplate)
      .find((b) => b.text() === endText)
    await endButton?.trigger('click')
    await flushPromises()

    expect(NetworkService.timedOutSession).toHaveBeenCalledWith('session-1', {
      timeout,
    })
    expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(event, {
      event,
    })
    expect(SessionService.endAndExitSession).toHaveBeenCalledTimes(1)
  })

  it.each([
    { mobile: false, position: 'fixed' },
    { mobile: true, position: 'static' },
  ])(
    'leaves the session toggle button $position when mobile is $mobile',
    ({ mobile, position }) => {
      const toggle = document.createElement('div')
      toggle.className = 'toggleButton'
      toggle.style.position = 'fixed'
      document.body.appendChild(toggle)
      useAppStore().mobileModeChange(mobile)

      mountTracked(component, { props })

      expect(toggle.style.position).toBe(position)
    }
  )
})

describe('TroubleMatchingModal unmount', () => {
  it('restores the session toggle button position on mobile', () => {
    const toggle = document.createElement('div')
    toggle.className = 'toggleButton'
    document.body.appendChild(toggle)
    useAppStore().mobileModeChange(true)

    const wrapper = mount(TroubleMatchingModal, {
      props: { sessionId: 'session-1', closeModal: vi.fn() },
    })
    expect(toggle.style.position).toBe('static')
    wrapper.unmount()

    expect(toggle.style.position).toBe('fixed')
  })
})
