import { beforeEach, describe, expect, test, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { useSubjectsStore } from '@/stores/subjects'
import { dayjs } from '@/utils/time-utils'
import FormDateInput from '@/components/FormInputs/FormDateInput.vue'
import Loader from '@/components/Loader.vue'
import StudentDetailsView from '@/views/DashboardView/TeacherDashboard/StudentDetailsView.vue'
import NetworkService from '@/services/NetworkService'
import { networkFailure } from '../../../helpers/network-error'

const algebraClassInfo = {
  id: 'classId',
  userId: 'userId',
  name: 'Algebra 1',
  code: '4BNK46',
  topicId: 1,
  active: true,
  totalStudents: 2,
  createdAt: '2024-07-22T22:31:36.124Z',
  updatedAt: '2024-07-22T22:31:36.124Z',
}
const bioClassInfo = {
  id: 'classId2',
  userId: 'userId2',
  name: 'Bio',
  code: '5COL57',
  topicId: 2,
  active: true,
  totalStudents: 3,
  createdAt: '2024-07-22T22:31:36.124Z',
  updatedAt: '2024-07-22T22:31:36.124Z',
}

function getDates(daysAgo: number) {
  const currentDate = new Date()
  const dateBefore = new Date(currentDate)
  dateBefore.setDate(currentDate.getDate() - daysAgo)

  const oneHourAfter = new Date(dateBefore)
  oneHourAfter.setHours(dateBefore.getHours() + 1)

  return [dateBefore.toISOString(), oneHourAfter.toISOString()]
}

const twoDaysAgo = getDates(2)
const tenDaysAgo = getDates(10)
const tenDaysAgoFilter = dayjs().subtract(10, 'days').format('YYYY-MM-DD')

const sessionDetails = [
  {
    id: 'session-1',
    name: 'algebraOne',
    endedAt: twoDaysAgo[1],
    createdAt: twoDaysAgo[0],
    firstName: 'Student',
    lastName: 'Example',
    messageCount: '4',
  },
  {
    id: 'session-2',
    name: 'algebraOne',
    endedAt: tenDaysAgo[1],
    createdAt: tenDaysAgo[0],
    firstName: 'Student',
    lastName: 'Example',
    messageCount: '5',
  },
  {
    id: 'session-3',
    name: 'biology',
    endedAt: twoDaysAgo[1],
    createdAt: twoDaysAgo[0],
    firstName: 'Student',
    lastName: 'Example',
    messageCount: '21',
  },
]

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    {
      path: '/dashboard/teacher',
      name: 'TeacherDashboard',
      children: [
        {
          path: 'class/:classId',
          name: 'ClassDetailsView',
          children: [
            {
              path: 'student/:studentId',
              name: 'StudentDetailsView',
              component: StudentDetailsView,
            },
          ],
        },
        {
          path: 'class/:classId/assignments',
          name: 'ClassAssignmentsView',
          children: [
            {
              path: ':assignmentId',
              name: 'AssignmentView',
              redirect: '',
            },
          ],
        },
      ],
    },
  ],
})

const getWrapper = async ({
  classInfo = algebraClassInfo,
  from = tenDaysAgoFilter,
}: { classInfo?: typeof algebraClassInfo; from?: string } = {}) => {
  useSubjectsStore().subjects = {
    algebraOne: {
      id: 2,
      name: 'algebraOne',
      displayName: 'Algebra 1',
      topicId: 1,
      topicName: 'math',
    },
    biology: {
      id: 10,
      name: 'biology',
      displayName: 'Biology',
      topicId: 2,
      topicName: 'science',
    },
  } as never
  useSubjectsStore().topics = [
    {
      id: 1,
      name: 'math',
      displayName: 'Math',
    },
    {
      id: 2,
      name: 'science',
      displayName: 'Science',
    },
  ] as never

  const wrapper = mount(StudentDetailsView, {
    global: {
      plugins: [router],
      provide: {
        classData: classInfo,
      },
    },
  })
  await flushPromises()
  await wrapper.findAllComponents(FormDateInput)[0].setValue(from)
  await flushPromises()

  return wrapper
}

const sessionRows = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[data-testid="session-row"]').map((row) => row.text())

describe('Student Details View', () => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'getStudentSessionDetails').mockResolvedValue({
      sessionDetails,
    })
  })

  test('Shows student sessions for default subject filters', async () => {
    const wrapper = await getWrapper()

    const rows = sessionRows(wrapper)
    expect(rows).toHaveLength(2)
    rows.forEach((row) => expect(row).toContain('Algebra 1'))
  })

  test('Filters sessions with just biology', async () => {
    const wrapper = await getWrapper({ classInfo: bioClassInfo })

    const rows = sessionRows(wrapper)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toContain('Biology')
  })

  test('Filter session with earlier dates', async () => {
    const wrapper = await getWrapper({
      from: dayjs().subtract(11, 'days').format('YYYY-MM-DD'),
    })

    const rows = sessionRows(wrapper)
    expect(rows).toHaveLength(2)
    rows.forEach((row) => expect(row).toContain('Algebra 1'))
  })

  test('Error when fetching student sessions', async () => {
    vi.spyOn(NetworkService, 'getStudentSessionDetails').mockRejectedValue(
      networkFailure()
    )

    const wrapper = await getWrapper()

    expect(sessionRows(wrapper)).toHaveLength(0)
    expect(wrapper.findComponent(Loader).exists()).toBe(false)
  })
})
