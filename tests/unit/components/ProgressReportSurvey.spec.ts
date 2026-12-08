import { beforeEach, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ProgressReportSurvey from '@/components/ProgressReportSurvey.vue'
import FeedbackTextarea from '@/components/FeedbackTextarea.vue'
import LargeButton from '@/components/LargeButton.vue'
import SurveyChipOption from '@/components/Surveys/SurveyChipOption.vue'
import SurveyImage from '@/components/Surveys/SurveyImage.vue'
import CrossIcon from '@/assets/cross.svg'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import Loader from '@/components/Loader.vue'
import { actualNetworkErrorFromServer } from '../helpers/network-error'

vi.mock('@/services/NetworkService')
vi.mock('@/services/AnalyticsService')

function surveyDefinition() {
  return {
    surveyId: 5,
    surveyTypeId: 7,
    survey: [
      {
        questionId: 3,
        questionText: 'Tell us more about the issue',
        displayPriority: 3,
        questionType: 'free response',
        responses: [{ responseId: 30, responseText: '' }],
      },
      {
        questionId: 1,
        questionText: 'Rate your analysis',
        displayPriority: 1,
        questionType: 'multiple choice',
        responses: [
          {
            responseId: 10,
            responseText: 'Like',
            responseDisplayPriority: 1,
            responseDisplayImage: 'like.svg',
          },
          {
            responseId: 11,
            responseText: 'Dislike',
            responseDisplayPriority: 2,
            responseDisplayImage: 'dislike.svg',
          },
        ],
      },
      {
        questionId: 2,
        questionText: 'What was the problem?',
        displayPriority: 2,
        questionType: 'multiple choice',
        responses: [
          {
            responseId: 20,
            responseText: 'Inaccurate',
            responseDisplayPriority: 1,
          },
          {
            responseId: 21,
            responseText: 'Unhelpful',
            responseDisplayPriority: 2,
          },
        ],
      },
    ],
  }
}

const submitSurvey = vi.mocked(NetworkService.submitSurvey)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(NetworkService.getProgressReportSurveyResponses).mockResolvedValue({
    survey: [],
  })
  vi.mocked(NetworkService.getProgressReportSurvey).mockResolvedValue({
    survey: surveyDefinition(),
  })
  submitSurvey.mockResolvedValue()
})

type Wrapper = Awaited<ReturnType<typeof mountSurvey>>

async function mountSurvey() {
  const wrapper = mount(ProgressReportSurvey, {
    props: { progressReportId: 'report-1' },
  })
  await flushPromises()
  return wrapper
}

const ratingOptions = (w: Wrapper) => w.findAllComponents(SurveyImage)
const problemChips = (w: Wrapper) => w.findAllComponents(SurveyChipOption)
const buttonLabelled = (w: Wrapper, label: string) =>
  w
    .findAllComponents(LargeButton)
    .find((b) => b.text() === label)!
    .find('[type="button"]')
const typeFeedback = (w: Wrapper, text: string) =>
  new DOMWrapper(w.findComponent(FeedbackTextarea).element).setValue(text)
const submitButton = (w: Wrapper) => buttonLabelled(w, 'Submit')

async function openProblemForm() {
  const wrapper = await mountSurvey()
  await ratingOptions(wrapper)[1].trigger('click')
  return wrapper
}

it('submits a Like right away and shows no follow-up form', async () => {
  const wrapper = await mountSurvey()

  await ratingOptions(wrapper)[0].trigger('click')
  await flushPromises()

  expect(submitSurvey).toHaveBeenCalledWith({
    surveyId: 5,
    surveyTypeId: 7,
    progressReportId: 'report-1',
    submissions: [{ questionId: 1, responseChoiceId: 10, openResponse: '' }],
  })
  expect(AnalyticsService.captureEvent).toHaveBeenCalledWith(
    EVENTS.PROGRESS_REPORT_SURVEY_SUBMITTED
  )
  expect(wrapper.text()).not.toContain('What was the problem?')
})

it('shows an error when saving a Like fails', async () => {
  submitSurvey.mockRejectedValue(
    await actualNetworkErrorFromServer(500, { err: 'boom' })
  )
  const wrapper = await mountSurvey()

  await ratingOptions(wrapper)[0].trigger('click')
  await flushPromises()

  expect(wrapper.text()).toContain('There was an error sending your feedback')
  expect(wrapper.findComponent(Loader).exists()).toBe(false)
})

it('shows the earlier rating instead of rating options', async () => {
  vi.mocked(NetworkService.getProgressReportSurveyResponses).mockResolvedValue({
    survey: [
      {
        response: 'Like',
        displayLabel: 'Like',
        score: 1,
        displayOrder: 1,
        questionId: 1,
      },
    ],
  })
  const wrapper = await mountSurvey()

  expect(wrapper.find('[alt="Liked"]').exists()).toBe(true)
  expect(ratingOptions(wrapper)).toHaveLength(1)
})

it('keeps submit disabled until a problem or text is entered', async () => {
  const wrapper = await openProblemForm()
  const submit = () => submitButton(wrapper)

  expect(submit().attributes('disabled')).toBeDefined()

  await problemChips(wrapper)[0].trigger('click')
  expect(submit().attributes('disabled')).toBeUndefined()

  await problemChips(wrapper)[0].trigger('click')
  expect(submit().attributes('disabled')).toBeDefined()

  await typeFeedback(wrapper, 'Too vague')
  expect(submit().attributes('disabled')).toBeUndefined()
})

it('submits one answer per selected problem plus the free text', async () => {
  const wrapper = await openProblemForm()

  const chips = problemChips(wrapper)
  await chips[0].trigger('click')
  await chips[1].trigger('click')
  await typeFeedback(wrapper, 'Too vague')
  await submitButton(wrapper).trigger('click')
  await flushPromises()

  expect(submitSurvey).toHaveBeenCalledWith({
    surveyId: 5,
    surveyTypeId: 7,
    progressReportId: 'report-1',
    submissions: [
      { questionId: 1, responseChoiceId: 11, openResponse: '' },
      { questionId: 2, responseChoiceId: 20, openResponse: '' },
      { questionId: 2, responseChoiceId: 21, openResponse: '' },
      { questionId: 3, responseChoiceId: 30, openResponse: 'Too vague' },
    ],
  })
  expect(wrapper.text()).toContain('Thank you for your feedback!')

  await buttonLabelled(wrapper, 'Close').trigger('click')
  expect(wrapper.text()).not.toContain('Thank you for your feedback!')
})

it.each([500, 422])(
  'shows a generic error and stays on the form when submitting fails with %s',
  async (status) => {
    submitSurvey.mockRejectedValue(
      await actualNetworkErrorFromServer(status, { err: 'server detail' })
    )
    const wrapper = await openProblemForm()

    await problemChips(wrapper)[0].trigger('click')
    await submitButton(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('There was an error sending your feedback')
    expect(wrapper.text()).not.toContain('server detail')
    expect(wrapper.text()).not.toContain('Thank you for your feedback!')
    expect(wrapper.findComponent(Loader).exists()).toBe(false)
  }
)

it('discards the typed answers when the form is closed', async () => {
  const wrapper = await openProblemForm()
  await problemChips(wrapper)[0].trigger('click')

  await wrapper.findComponent(CrossIcon).trigger('click')
  await ratingOptions(wrapper)[1].trigger('click')

  expect(submitButton(wrapper).attributes('disabled')).toBeDefined()
})
