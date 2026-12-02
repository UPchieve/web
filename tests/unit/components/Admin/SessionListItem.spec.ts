import { beforeEach, expect, it } from 'vitest'
import { RouterLinkStub, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SessionListItem from '@/components/Admin/SessionListItem.vue'
import { useSubjectsStore } from '@/stores/subjects'

const session = {
  _id: 'session-1',
  createdAt: '2026-03-04T15:06:07.000Z',
  subTopic: 'algebraOne',
  totalMessages: 4,
  studentFirstName: 'Stu',
}

function render(overrides: Record<string, unknown> = {}) {
  return shallowMount(SessionListItem, {
    props: { session: { ...session, ...overrides } },
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  useSubjectsStore().$patch({
    subjects: { algebraOne: { displayName: 'Algebra 1' } } as never,
  })
})

it.each([
  { overrides: {}, status: '⌛ Student waiting' },
  {
    overrides: { volunteerEmail: 'v@x.org' },
    status: '✅ Paired, in progress',
  },
  { overrides: { volunteer: 'v1' }, status: '✅ Paired, in progress' },
  {
    overrides: { endedAt: '2026-03-04T16:00:00.000Z' },
    status: '❌ Not paired',
  },
  {
    overrides: { endedAt: '2026-03-04T16:00:00.000Z', volunteer: 'v1' },
    status: '✅ Paired, ended',
  },
])('shows "$status" for $overrides', ({ overrides, status }) => {
  expect(render(overrides).text()).toContain(status)
})

it.each([
  { totalMessages: 1, text: '1 message' },
  { totalMessages: 4, text: '4 messages' },
])('shows "$text"', ({ totalMessages, text }) => {
  expect(render({ totalMessages }).text()).toContain(text)
})

it('shows the subject name, then the student, a dash for no rating and the coach', () => {
  const text = render({ volunteerFirstName: 'Vee' }).text()
  expect(text).toContain('Algebra 1')
  expect(text).toContain('Stu-Vee (Coach)')
})
