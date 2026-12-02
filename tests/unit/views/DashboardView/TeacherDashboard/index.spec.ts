import { beforeEach, describe, expect, test, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import { useAppModalStore } from '@/stores/app/modal'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSubjectsStore } from '@/stores/subjects'
import { useUserStore } from '@/stores/user'
import NetworkService from '@/services/NetworkService'
import type { TeacherClassWithStudentsPublic } from '@/types/teachers'
import TeacherDashboard from '@/views/DashboardView/TeacherDashboard/index.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../../../helpers/network-error'

type NetworkResponse<K extends keyof typeof NetworkService> = Awaited<
  ReturnType<(typeof NetworkService)[K]>
>

vi.mock('@/services/AnalyticsService')

const { toastCreate } = vi.hoisted(() => ({
  toastCreate: vi.fn(async () => ({ present: vi.fn() })),
}))

vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/vue')>()),
  toastController: { create: toastCreate },
}))

const topics = [
  {
    id: 1,
    name: 'math',
    displayName: 'Math',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/math.svg',
    dashboardOrder: 1,
    trainingOrder: 1,
  },
  {
    id: 2,
    name: 'science',
    displayName: 'Science',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/science.svg',
    dashboardOrder: 3,
    trainingOrder: 2,
  },
  {
    id: 3,
    name: 'college',
    displayName: 'College Counseling',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/college.svg',
    dashboardOrder: 5,
    trainingOrder: 5,
  },
  {
    id: 5,
    name: 'readingWriting',
    displayName: 'English',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/english.svg',
    dashboardOrder: 2,
    trainingOrder: 3,
  },
  {
    id: 6,
    name: 'socialStudies',
    displayName: 'Social Studies',
    iconLink:
      'https://cdn.upchieve.org/site-images/topic-icons/social-studies.svg',
    dashboardOrder: 4,
    trainingOrder: 4,
  },
  {
    id: 4,
    name: 'sat',
    displayName: 'SAT & ACT Prep',
    iconLink: 'https://cdn.upchieve.org/site-images/topic-icons/sat.svg',
    dashboardOrder: 6,
    trainingOrder: 6,
  },
]

const stubTemplate = { template: '<div />' }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    {
      path: '/dashboard/teacher',
      name: 'TeacherDashboard',
      component: TeacherDashboard,
      meta: { breadcrumb: 'Classes' },
      children: [
        {
          path: 'class/:classId',
          name: 'ClassDetailsView',
          component: stubTemplate,
          meta: { breadcrumb: 'Class Details' },
          children: [
            {
              path: 'student/:studentId',
              name: 'StudentDetailsView',
              component: stubTemplate,
              meta: { breadcrumb: 'Student Details' },
            },
          ],
        },
        {
          path: 'class/:classId/assignments',
          name: 'ClassAssignmentsView',
          component: stubTemplate,
          meta: { breadcrumb: 'Class Details' },
          children: [
            {
              path: ':assignmentId',
              name: 'AssignmentView',
              component: stubTemplate,
              meta: { breadcrumb: 'Assignment Details' },
            },
          ],
        },
      ],
    },
  ],
})

const getWrapper = async () => {
  useSubjectsStore().topics = topics as never
  useUserStore().setUser({
    id: 'userId',
    firstName: 'Teacher',
    userType: 'teacher',
  })

  const wrapper = mount(TeacherDashboard, {
    global: { plugins: [router] },
  })

  await flushPromises()

  return wrapper
}

describe('Teacher Dashboard', () => {
  const classes: TeacherClassWithStudentsPublic[] = [
    {
      id: 'class-id',
      userId: 'user-id',
      name: 'Algebra 1',
      code: '4BNK46',
      topicId: 1,
      active: true,
      totalStudents: 2,
      createdAt: '2025-01-01T00:00:00.000Z',
      students: [],
    },
  ]

  beforeEach(async () => {
    toastCreate.mockClear()
    await router.push(`/dashboard/teacher`)
    vi.spyOn(NetworkService, 'getTopics').mockResolvedValue({
      topics,
    } as NetworkResponse<'getTopics'>)
  })

  describe('Show teacher dash', () => {
    test('with no classes', async () => {
      vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
        teacherClasses: [] as TeacherClassWithStudentsPublic[],
      } as NetworkResponse<'getTeacherClasses'>)
      const wrapper = await getWrapper()
      const noClassesMsg = wrapper.find('[data-testid="empty-classes-msg"]')
      expect(noClassesMsg.exists()).toBe(true)
    })

    test('with classes', async () => {
      vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
        teacherClasses: classes,
      } as NetworkResponse<'getTeacherClasses'>)
      const wrapper = await getWrapper()
      const classesContainer = wrapper.find('[data-testid="classes-container"]')
      expect(classesContainer.exists()).toBe(true)
    })
  })

  test('goes to class details page when class is selected', async () => {
    const routerPushSpy = vi.spyOn(router, 'push')

    vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
      teacherClasses: classes,
    } as NetworkResponse<'getTeacherClasses'>)
    const wrapper = await getWrapper()
    const classDetailsBtn = wrapper.find(
      `[data-testid="class-details-${classes[0].id}"]`
    )
    classDetailsBtn.trigger('click')
    expect(routerPushSpy).toHaveBeenCalledOnce()
    expect(routerPushSpy).toHaveBeenCalledWith(
      `/dashboard/teacher/class/${classes[0].id}`
    )
  })

  describe('when a class request fails', () => {
    const toastedDanger = (message: string) =>
      expect(toastCreate).toHaveBeenCalledWith(
        expect.objectContaining({ color: 'danger', message })
      )

    test.each([
      [
        'the server error',
        networkErrorFromServer(500, { err: 'Server said no' }),
        'Server said no',
      ],
      [
        'the generic text without a response',
        networkFailure(),
        'Unable to load your classes. Please refresh the page and try again.',
      ],
    ])('loading classes toasts %s', async (_name, err, message) => {
      vi.spyOn(NetworkService, 'getTeacherClasses').mockRejectedValue(err)
      await getWrapper()
      toastedDanger(message)
    })

    test.each([
      [
        'the server error',
        networkErrorFromServer(422, { err: 'Name taken' }),
        'Name taken',
      ],
      [
        'the generic text without a response',
        networkFailure(),
        'Unable to create class.',
      ],
    ])('creating a class toasts %s', async (_name, err, message) => {
      vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
        teacherClasses: [] as TeacherClassWithStudentsPublic[],
      } as NetworkResponse<'getTeacherClasses'>)
      const createTeacherClass = vi
        .spyOn(NetworkService, 'createTeacherClass')
        .mockRejectedValue(err)
      useFeatureFlagsStore().toggleFlags[
        POSTHOG_FEATURE_FLAGS.TEACHER_GUIDANCE_EXPERIMENT
      ] = true
      await router.push('/dashboard/teacher?action=assign-tutoring')
      await getWrapper()
      toastCreate.mockClear()

      await useAppModalStore().modalTemplateProps.createTeacherClass({
        className: 'Algebra',
        topicId: 1,
      })

      expect(createTeacherClass).toHaveBeenCalledWith('Algebra', 1)
      toastedDanger(message)
    })
  })

  describe('breadcrumbs', () => {
    beforeEach(async () => {
      vi.spyOn(NetworkService, 'getTopics').mockResolvedValue({
        topics,
      } as NetworkResponse<'getTopics'>)
      vi.spyOn(NetworkService, 'getTeacherClasses').mockResolvedValue({
        teacherClasses: [] as TeacherClassWithStudentsPublic[],
      } as NetworkResponse<'getTeacherClasses'>)
    })
    async function mountAt(path: string) {
      await router.push(path)
      return getWrapper()
    }

    const labels = (wrapper: VueWrapper) =>
      wrapper
        .find('[data-testid="breadcrumbs"]')
        .findAll('[data-testid]')
        .map((crumb) => crumb.attributes('data-testid'))

    test('breadcrumbs do not appear on dashboard page', async () => {
      const wrapper = await mountAt('/dashboard/teacher')
      expect(wrapper.find('[data-testid="breadcrumbs"]').exists()).toBeFalsy()
    })

    test('class details view renders "Class Details" as the current page, not a link', async () => {
      const wrapper = await mountAt('/dashboard/teacher/class/123')
      expect(labels(wrapper)).toEqual(['Classes', 'Class Details'])
      expect(wrapper.find('a[data-testid="Class Details"]').exists()).toBe(
        false
      )
      expect(wrapper.find('span[data-testid="Class Details"]').exists()).toBe(
        true
      )
      expect(wrapper.find('a[data-testid="Classes"]').exists()).toBe(true)
    })

    test('student details view renders "Student Details" as the current page, not a link', async () => {
      const wrapper = await mountAt('/dashboard/teacher/class/123/student/000')
      expect(labels(wrapper)).toEqual([
        'Classes',
        'Class Details',
        'Student Details',
      ])
      expect(wrapper.find('a[data-testid="Student Details"]').exists()).toBe(
        false
      )
      expect(wrapper.find('span[data-testid="Student Details"]').exists()).toBe(
        true
      )
      expect(wrapper.find('a[data-testid="Classes"]').exists()).toBe(true)
      expect(wrapper.find('a[data-testid="Class Details"]').exists()).toBe(true)
    })

    test('assignment details view renders "Assignment Details" as the current page, not a link', async () => {
      const wrapper = await mountAt(
        '/dashboard/teacher/class/123/assignments/999'
      )
      expect(labels(wrapper)).toEqual([
        'Classes',
        'Class Details',
        'Assignment Details',
      ])
      expect(wrapper.find('a[data-testid="Assignment Details"]').exists()).toBe(
        false
      )
      expect(
        wrapper.find('span[data-testid="Assignment Details"]').exists()
      ).toBe(true)
      expect(wrapper.find('a[data-testid="Classes"]').exists()).toBe(true)
      expect(wrapper.find('a[data-testid="Class Details"]').exists()).toBe(true)
    })

    test('student detail links "Class Details" back to the Students tab', async () => {
      const wrapper = await mountAt('/dashboard/teacher/class/123/student/456')
      const link = wrapper.find('[data-testid="Class Details"]')
      await link.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe('ClassDetailsView')
    })

    test('student detail links "Classes" back to the dashboard', async () => {
      const wrapper = await mountAt('/dashboard/teacher/class/123/student/456')
      const link = wrapper.find('[data-testid="Classes"]')
      await link.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe('TeacherDashboard')
    })

    test('assignment detail links "Class Details" back to the Assignments tab', async () => {
      const wrapper = await mountAt(
        '/dashboard/teacher/class/123/assignments/789'
      )
      const link = wrapper.find('[data-testid="Class Details"]')
      await link.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe('ClassAssignmentsView')
    })

    test('assignment detail links "Classes" back to the Assignments tab', async () => {
      const wrapper = await mountAt(
        '/dashboard/teacher/class/123/assignments/789'
      )
      const link = wrapper.find('[data-testid="Classes"]')
      await link.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.name).toBe('TeacherDashboard')
    })
  })
})
