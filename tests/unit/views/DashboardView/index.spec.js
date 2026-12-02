import { shallowMount } from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import DashboardView from '@/views/DashboardView/index.vue'
import VolunteerDashboard from '@/views/DashboardView/VolunteerDashboard/index.vue'
import StudentDashboard from '@/views/DashboardView/StudentDashboard/index.vue'
import TeacherDashboard from '@/views/DashboardView/TeacherDashboard/index.vue'

const getWrapper = (isAuthenticated = true, userType = 'student') => {
  useUserStore().setUser({
    id: isAuthenticated ? '123' : undefined,
    userType,
  })

  return shallowMount(DashboardView, {
    global: { mocks: { $router: { replace: vi.fn() } } },
  })
}

describe('DashboardView', () => {
  it('renders StudentDashboard', () => {
    const wrapper = getWrapper(true, 'student')
    expect(wrapper.findComponent(StudentDashboard).exists()).toBe(true)
  })

  it('renders VolunteerDashboard', () => {
    const wrapper = getWrapper(true, 'volunteer')
    expect(wrapper.findComponent(VolunteerDashboard).exists()).toBe(true)
  })

  it('renders TeacherDashboard', () => {
    const wrapper = getWrapper(true, 'teacher')
    expect(wrapper.findComponent(TeacherDashboard).exists()).toBe(true)
  })
})
