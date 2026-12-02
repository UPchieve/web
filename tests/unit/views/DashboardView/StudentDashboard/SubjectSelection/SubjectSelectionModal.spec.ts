import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import SubjectSelectionModal from '@/views/DashboardView/StudentDashboard/SubjectSelection/SubjectSelectionModal.vue'
import RequestCoachSubjectModal from '@/components/RequestCoachSubjectModal.vue'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { useAppStore } from '@/stores/app'
import { useAppModalStore } from '@/stores/app/modal'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { POSTHOG_FEATURE_FLAGS } from '@/consts'
import type { SurveyQueryResponsePublic } from '@upchieve/api-contracts/surveys'
import { networkFailure } from '../../../../helpers/network-error'

const survey: SurveyQueryResponsePublic = {
  surveyId: 1,
  surveyTypeId: 2,
  survey: [1, 2].map((questionId) => ({
    questionId,
    questionText: `Question ${questionId}`,
    displayPriority: questionId,
    questionType: 'free response',
    responses: [],
  })),
}

const modalData = {
  topic: 'math',
  title: 'Math',
  acceptText: 'Go',
  subtopics: ['algebraOne', 'applicationEssays'],
  subtopicDisplayNames: { algebraOne: 'Algebra 1' },
  sessionArgs: { requestedVolunteerId: 'v1' },
}

const coachSubjects = [
  {
    name: 'algebraOne',
    displayName: 'Algebra 1',
    topicName: 'math',
    topicDisplayName: 'Math',
    active: true,
  },
]

const PresessionSurveyStub = defineComponent({
  props: { subject: { type: String, required: true } },
  emits: ['survey-completed'],
  setup:
    (props, { emit }) =>
    () =>
      h(
        'button',
        {
          'data-testid': 'finish-survey',
          onClick: () => emit('survey-completed'),
        },
        props.subject
      ),
})

async function mountModal(data: Record<string, unknown>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/start')
  const wrapper = mount(SubjectSelectionModal, {
    props: { modalData: data },
    global: {
      plugins: [router],
      stubs: {
        PresessionSurvey: PresessionSurveyStub,
        RequestCoachSubjectModal: true,
      },
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('SubjectSelectionModal', () => {
  beforeEach(() => {
    vi.spyOn(NetworkService, 'getPresessionSurvey').mockResolvedValue(survey)
    vi.spyOn(LoggerService, 'noticeError').mockImplementation(() => {})
    useAppStore().$patch({ mobileMode: true })
  })

  it.each([
    ['Math', 'Choose a Math subject'],
    ['English', 'Choose an English subject'],
  ])('titles %s as "%s"', async (title, expected) => {
    const { wrapper } = await mountModal({ ...modalData, title })
    expect(wrapper.text()).toContain(expected)
  })

  it('enables accept when a subject is picked', async () => {
    const { wrapper } = await mountModal(modalData)
    await wrapper
      .find('[data-testid="start-session-algebraOne"]')
      .trigger('click')
    expect(wrapper.emitted('enable-accept')?.at(-1)).toEqual([true])
  })

  it('opens the survey for a preselected subject and starts the session when it finishes', async () => {
    const { wrapper, router } = await mountModal({
      ...modalData,
      preSelectedSubtopic: 'algebraOne',
    })
    const finish = wrapper.find('[data-testid="finish-survey"]')
    expect(finish.text()).toBe('algebraOne')
    await finish.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/session/math/algebra-one?requestedVolunteerId=v1'
    )
  })

  it('sends a training pick to its quiz', async () => {
    const { wrapper, router } = await mountModal({
      ...modalData,
      trainingSelect: true,
    })
    await wrapper
      .find('[data-testid="start-session-algebraOne"]')
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/training/algebra-one/quiz')
  })

  it.each([
    [true, 'EssayHelpModal'],
    [false, null],
  ])('with the essay flag %s opens %s', async (flag, component) => {
    useFeatureFlagsStore().$patch({
      toggleFlags: { [POSTHOG_FEATURE_FLAGS.ASYNC_ESSAY_REVIEW]: flag },
    } as never)
    const { wrapper } = await mountModal(modalData)
    await wrapper
      .find('[data-testid="start-session-applicationEssays"]')
      .trigger('click')
    expect(useAppModalStore().component).toBe(component)
  })

  describe('coach request', () => {
    const coachData = {
      volunteerSubjects: coachSubjects,
      volunteerName: 'Sam',
      onSubjectSelected: vi.fn(),
    }

    it('loads the first subject survey and lets the student pick it', async () => {
      const { wrapper } = await mountModal(coachData)
      const picker = wrapper.findComponent(RequestCoachSubjectModal)
      expect(NetworkService.getPresessionSurvey).toHaveBeenCalledWith(
        'algebraOne'
      )
      expect(picker.props('totalSteps')).toBe(3)

      await picker.props('onSelect')('algebraOne')
      await flushPromises()
      expect(coachData.onSubjectSelected).toHaveBeenCalledWith('algebraOne')
      expect(wrapper.find('[data-testid="finish-survey"]').exists()).toBe(true)
    })

    it('shows an alert when the survey fails to load', async () => {
      vi.mocked(NetworkService.getPresessionSurvey).mockRejectedValue(
        networkFailure()
      )
      const { wrapper } = await mountModal(coachData)
      expect(wrapper.text()).toContain(
        "Couldn't load the form. Please try again."
      )
    })
  })
})
