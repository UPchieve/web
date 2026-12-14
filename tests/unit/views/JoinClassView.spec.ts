import { faker } from '@faker-js/faker'
import {
  beforeEach,
  describe,
  expect,
  type MockInstance,
  test,
  vi,
} from 'vitest'
import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import router from '@/router'
import NetworkService from '@/services/NetworkService'
import JoinClassView from '@/views/JoinClassView.vue'
import FormInput from '@/components/FormInput.vue'
import GradeLevelSelect from '@/components/GradeLevelSelect.vue'
import {
  networkErrorFromServer,
  networkFailure,
} from '../helpers/network-error'

function getWrapper() {
  return mount(JoinClassView, {
    global: {
      plugins: [router],
    },
  })
}

function getElements(wrapper: VueWrapper) {
  return {
    inputClassCode: wrapper.find('[data-testid="input-class-code"]'),
    inputEmail: wrapper.find('[data-testid="input-email"]'),
    buttonSubmit: wrapper.find('[data-testid="button-submit"]'),
    textClassCode: wrapper.find('[data-testid="text-class-code"]'),
    linkNotYourClass: wrapper.find('[data-testid="link-not-your-class"]'),
    formErrors: wrapper.find('[data-testid="form-errors"]'),
  }
}

async function selectGradeLevel(wrapper: VueWrapper, gradeLevel: string) {
  await wrapper.findComponent(GradeLevelSelect).setValue(gradeLevel)
}

type AddStudentToClass = Awaited<
  ReturnType<typeof NetworkService.addStudentToClass>
>

describe('JoinClassView', () => {
  let routerPushSpy: MockInstance

  beforeEach(async () => {
    routerPushSpy = vi.spyOn(router, 'push')
    NetworkService.user = vi.fn().mockResolvedValue({
      user: {},
    })
  })

  test('student can join a class when signed in', async () => {
    vi.spyOn(NetworkService, 'addStudentToClass').mockResolvedValue({
      teacherClass: {},
    } as AddStudentToClass)

    const wrapper = getWrapper()
    const { inputClassCode, inputEmail, buttonSubmit } = getElements(wrapper)

    expect(inputClassCode.exists()).toBeTruthy()
    expect(inputEmail.exists()).toBeTruthy()

    await wrapper.vm.$nextTick()
    expect(buttonSubmit.attributes('disabled')).toBeDefined()

    const classCode = faker.string.alphanumeric(6)
    const email = faker.internet.email()
    const gradeLevel = '6th'
    await inputClassCode.setValue(classCode)
    await inputEmail.setValue(email)
    await selectGradeLevel(wrapper, gradeLevel)

    await wrapper.vm.$nextTick()
    expect(buttonSubmit.attributes('disabled')).toBeUndefined()
    await buttonSubmit.trigger('click')

    expect(NetworkService.addStudentToClass).toHaveBeenCalledOnce()
    expect(NetworkService.addStudentToClass).toHaveBeenCalledWith({
      email,
      classCode,
      gradeLevel,
    })

    expect(routerPushSpy).toHaveBeenCalledOnce()
    expect(routerPushSpy).toHaveBeenCalledWith(
      `/dashboard?classCode=${classCode}`
    )
  })

  test('redirect student to login with query params when there is an account', async () => {
    vi.spyOn(NetworkService, 'addStudentToClass').mockResolvedValue({
      isExistingStudent: true,
    } as AddStudentToClass)

    const wrapper = getWrapper()
    const { inputClassCode, inputEmail, buttonSubmit } = getElements(wrapper)

    const classCode = faker.string.alphanumeric(6)
    const email = faker.internet.email()
    const gradeLevel = '10th'
    inputClassCode.setValue(classCode)
    inputEmail.setValue(email)
    await selectGradeLevel(wrapper, gradeLevel)

    await wrapper.vm.$nextTick()
    await buttonSubmit.trigger('click')

    expect(NetworkService.addStudentToClass).toHaveBeenCalledOnce()
    expect(NetworkService.addStudentToClass).toHaveBeenCalledWith({
      email,
      classCode,
      gradeLevel,
    })

    expect(routerPushSpy).toHaveBeenCalledOnce()

    const firstCallArg = routerPushSpy.mock.calls[0][0]
    const url = new URL(firstCallArg, 'http://localhost:8080')
    expect(url.pathname).toBe('/login')
    expect(url.searchParams.get('redirect')).toContain(
      `/join-class/${classCode}`
    )
    expect(url.searchParams.get('message')).toBeDefined()
    const redirectParams = new URLSearchParams(
      (url.searchParams.get('redirect') ?? '').split('?')[1]
    )
    expect(redirectParams.get('email')).toBe(email)
    expect(redirectParams.get('classCode')).toBe(classCode)
    expect(redirectParams.get('gradeLevel')).toBe(gradeLevel)
  })

  test('redirect student to finish creating account if no account', async () => {
    vi.spyOn(NetworkService, 'addStudentToClass').mockResolvedValue({
      isExistingStudent: false,
    } as AddStudentToClass)

    const wrapper = getWrapper()
    const { inputClassCode, inputEmail, buttonSubmit } = getElements(wrapper)

    const classCode = faker.string.alphanumeric(6)
    const email = faker.internet.email()
    const gradeLevel = '10th'
    inputClassCode.setValue(classCode)
    inputEmail.setValue(email)
    await selectGradeLevel(wrapper, gradeLevel)

    await wrapper.vm.$nextTick()
    await buttonSubmit.trigger('click')

    expect(NetworkService.addStudentToClass).toHaveBeenCalledOnce()
    expect(NetworkService.addStudentToClass).toHaveBeenCalledWith({
      email,
      classCode,
      gradeLevel,
    })

    expect(routerPushSpy).toHaveBeenCalledOnce()

    const firstCallArg = routerPushSpy.mock.calls[0][0]
    expect(firstCallArg.name).toBe('SignupView')
    expect(firstCallArg.params).toEqual({
      userType: 'student',
      step: 'account',
    })
    expect(firstCallArg.query).toEqual({ email, classCode, gradeLevel })
  })

  test.each([
    [
      'a server error',
      networkErrorFromServer(500, { err: 'Server said no' }),
      'Server said no',
    ],
    [
      'an invalid class code',
      networkErrorFromServer(422, { err: 'ignored' }),
      'Invalid class code ABC123',
    ],
    ['no response', networkFailure(), 'Something went wrong'],
  ])(
    'shows the error for %s when the student cannot join',
    async (_, rejection, expected) => {
      vi.spyOn(NetworkService, 'addStudentToClass').mockRejectedValue(rejection)
      await router.push({ path: '/join-class', query: { gradeLevel: '12th' } })
      const wrapper = getWrapper()
      const { inputClassCode, inputEmail, buttonSubmit } = getElements(wrapper)

      inputClassCode.setValue('ABC123')
      inputEmail.setValue(faker.internet.email())

      await wrapper.vm.$nextTick()
      await buttonSubmit.trigger('click')
      await flushPromises()

      const { formErrors } = getElements(wrapper)
      expect(formErrors.exists()).toBe(true)
      expect(formErrors.findAll('li')[0].text()).toContain(expected)
    }
  )

  test('the form does not include class code input if the class code is in the URL', async () => {
    await flushPromises()
    const classCode = 'abc123'
    await router.push(`/join-class/${classCode}`)
    await router.isReady()

    const wrapper = getWrapper()
    const { textClassCode, inputClassCode, inputEmail, buttonSubmit } =
      getElements(wrapper)

    expect(inputClassCode.exists()).toBe(false)
    expect(textClassCode.text()).toBe(`Class code: ${classCode.toUpperCase()}`)

    await wrapper.vm.$nextTick()
    expect(buttonSubmit.attributes('disabled')).toBeDefined()

    const email = faker.internet.email()
    const gradeLevel = '9th'
    inputEmail.setValue(email)
    await selectGradeLevel(wrapper, gradeLevel)

    await wrapper.vm.$nextTick()
    expect(buttonSubmit.attributes('disabled')).toBeUndefined()
  })

  test('the form resets if the student selects the class code is not correct', async () => {
    await flushPromises()
    const classCode = '987ZYX'
    await router.push(`/join-class/${classCode}`)
    await router.isReady()

    const wrapper = getWrapper()
    const { linkNotYourClass } = getElements(wrapper)

    expect(wrapper.vm.$route.params.classCode).toBe(classCode)
    expect(linkNotYourClass.text()).toBe('Not your class?')
    expect(getElements(wrapper).textClassCode.text()).toBe(
      `Class code: ${classCode}`
    )
    expect(getElements(wrapper).inputClassCode.exists()).toBe(false)

    await linkNotYourClass.trigger('click')
    await router.isReady()
    await flushPromises()

    expect(wrapper.vm.$route.params.classCode).toBe('')
    expect(getElements(wrapper).textClassCode.exists()).toBe(false)
    expect(getElements(wrapper).inputClassCode.exists()).toBe(true)
    expect(wrapper.findComponent(FormInput).props('modelValue')).toBe('')
  })
})
