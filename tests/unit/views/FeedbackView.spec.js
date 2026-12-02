import {
  enableAutoUnmount,
  flushPromises,
  mount,
  RouterLinkStub,
} from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import { vi } from 'vitest'
import { page, userEvent } from '@vitest/browser/context'
import FeedbackView from '@/views/FeedbackView.vue'
import NetworkService from '@/services/NetworkService'
import {
  caresChoices,
  caresQuestion,
  favoriteQuestion,
  guidelineQuestion,
  openFeedbackQuestion,
  safetyQuestion,
  sorryToHearQuestion,
  starGoalQuestion,
} from '../fixtures/surveys'

const { mockedRoute, mockedRouter } = vi.hoisted(() => ({
  mockedRoute: { params: { sessionId: 'session-id' } },
  mockedRouter: { replace: vi.fn(), push: vi.fn() },
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal()),
  useRoute: () => mockedRoute,
  useRouter: () => mockedRouter,
}))

vi.mock('@/services/AnalyticsService', () => ({
  default: { captureEvent: () => {} },
}))

vi.mock('@/services/NetworkService', async (importOriginal) => ({
  ...(await importOriginal()),
  default: {
    getSession: () =>
      Promise.resolve({
        data: {
          session: {
            id: 'session-id',
            _id: 'session-id',
            subTopic: 'algebraOne',
            volunteer: { _id: 'coach-id', firstName: 'Coach' },
            student: { firstName: 'Student' },
          },
        },
      }),
    getPostsessionSurveyResponse: vi.fn(() => Promise.resolve({ data: [] })),
    getPostsessionSurvey: vi.fn(() =>
      Promise.resolve({
        data: {
          survey: { surveyId: 33, surveyTypeId: 2, survey: [caresQuestion] },
        },
      })
    ),
    checkIsFavoriteVolunteer: vi.fn(() =>
      Promise.resolve({ data: { isFavorite: false } })
    ),
    getRemainingFavoriteVolunteers: vi.fn(() =>
      Promise.resolve({ data: { remaining: 3 } })
    ),
    submitSurvey: vi.fn(() => Promise.resolve({})),
    updateFavoriteVolunteerStatus: vi.fn(() => Promise.resolve({})),
  },
}))

describe('FeedbackView', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  const submitButton = () => page.getByRole('button', { name: 'Submit' })
  const goalStar = (index) =>
    page.getByRole('img', { name: /image showing answer option/ }).nth(index)

  function mountFeedback(userType = 'student') {
    useUserStore().setUser({ id: 'student-id', userType })
    return mount(FeedbackView, {
      attachTo: document.body,
      global: {
        stubs: { RouterLink: RouterLinkStub },
      },
    })
  }

  it('lets the student answer a 1 to 5 question grouped under its title', async () => {
    mountFeedback()
    await flushPromises()

    await userEvent.click(page.getByText('Somewhat'))

    await expect.element(caresChoices().nth(2)).toBeChecked()
    await expect.element(submitButton()).toBeEnabled()
    expect(mockedRouter.replace).not.toHaveBeenCalled()
  })

  const kindCases = [
    {
      kind: 'star goal',
      question: starGoalQuestion,
      header: 'Your Goal',
      control: () => goalStar(0),
    },
    {
      kind: 'star goal for a volunteer',
      userType: 'volunteer',
      question: starGoalQuestion,
      header: "Student's Progress",
      control: () => goalStar(0),
    },
    {
      kind: 'safety radio',
      question: safetyQuestion,
      header: 'Your Concerns',
      control: () =>
        page.getByRole('radio', { name: 'Yes', includeHidden: true }),
    },
    {
      kind: 'open feedback',
      question: openFeedbackQuestion,
      header: 'Your Thoughts',
      control: () => page.getByRole('textbox'),
    },
  ]
  it.each(kindCases)(
    'renders the $kind question under its section header',
    async ({ question, header, control, userType }) => {
      NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
        data: { survey: { surveyId: 33, surveyTypeId: 2, survey: [question] } },
      })
      mountFeedback(userType)
      await flushPromises()

      await expect
        .element(page.getByText(header, { exact: true }))
        .toBeVisible()
      await expect.element(control()).toBeInTheDocument()
    }
  )

  const revealCases = [
    {
      description: 'a low goal rating shows the what-went-wrong chips',
      questions: [starGoalQuestion, sorryToHearQuestion],
      click: () => goalStar(0),
      revealed: () => page.getByText('Coach was late'),
    },
    {
      description: 'a high goal rating shows the favorite-coach radios',
      questions: [starGoalQuestion, favoriteQuestion],
      click: () => goalStar(2),
      revealed: () =>
        page.getByRole('radio', { name: 'Yes', includeHidden: true }),
    },
    {
      description: 'a safety yes shows the guideline checkboxes',
      questions: [safetyQuestion, guidelineQuestion],
      click: () => page.getByText('Yes', { exact: true }),
      revealed: () => page.getByRole('checkbox', { name: 'Profanity' }),
    },
  ]
  it.each(revealCases)(
    '$description',
    async ({ questions, click, revealed }) => {
      NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
        data: { survey: { surveyId: 33, surveyTypeId: 2, survey: questions } },
      })
      mountFeedback()
      await flushPromises()
      await expect.element(revealed()).not.toBeInTheDocument()

      await userEvent.click(click())

      await expect.element(revealed()).toBeInTheDocument()
    }
  )

  it('keeps the favorite-coach radios hidden after a high rating when no favorites remain', async () => {
    NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
      data: {
        survey: {
          surveyId: 33,
          surveyTypeId: 2,
          survey: [starGoalQuestion, favoriteQuestion],
        },
      },
    })
    NetworkService.getRemainingFavoriteVolunteers.mockResolvedValueOnce({
      data: { remaining: 0 },
    })
    mountFeedback()
    await flushPromises()
    expect(NetworkService.getRemainingFavoriteVolunteers).toHaveBeenCalled()

    await userEvent.click(goalStar(2))
    await flushPromises()

    expect(
      page.getByRole('radio', { name: 'Yes', includeHidden: true }).query()
    ).toBeNull()
  })

  it('hides the guideline checkboxes again when the safety answer changes to no', async () => {
    NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
      data: {
        survey: {
          surveyId: 33,
          surveyTypeId: 2,
          survey: [safetyQuestion, guidelineQuestion],
        },
      },
    })
    mountFeedback()
    await flushPromises()
    await userEvent.click(page.getByText('Yes', { exact: true }))
    await expect
      .element(page.getByRole('checkbox', { name: 'Profanity' }))
      .toBeInTheDocument()

    await userEvent.click(page.getByText('No', { exact: true }))

    await expect
      .element(page.getByRole('checkbox', { name: 'Profanity' }))
      .not.toBeInTheDocument()
  })

  it('shows the what-went-wrong chips as neither radios nor checkboxes', async () => {
    NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
      data: {
        survey: {
          surveyId: 33,
          surveyTypeId: 2,
          survey: [starGoalQuestion, sorryToHearQuestion],
        },
      },
    })
    mountFeedback()
    await flushPromises()

    await userEvent.click(goalStar(0))

    await expect.element(page.getByText('Coach was late')).toBeInTheDocument()
    await expect
      .element(
        page.getByRole('radio', { name: 'Coach was late', includeHidden: true })
      )
      .not.toBeInTheDocument()
    await expect
      .element(
        page.getByRole('checkbox', {
          name: 'Coach was late',
          includeHidden: true,
        })
      )
      .not.toBeInTheDocument()
  })

  it('keeps submit disabled until a question is answered', async () => {
    mountFeedback()
    await flushPromises()

    await expect.element(submitButton()).toBeDisabled()
  })

  it('submits the answers, expanding chips and dropping cleared or empty ones', async () => {
    NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
      data: {
        survey: {
          surveyId: 33,
          surveyTypeId: 2,
          survey: [
            starGoalQuestion,
            sorryToHearQuestion,
            safetyQuestion,
            guidelineQuestion,
            openFeedbackQuestion,
          ],
        },
      },
    })
    mountFeedback()
    await flushPromises()
    await userEvent.click(goalStar(0))
    await userEvent.click(page.getByText('Coach was late'))
    await userEvent.click(page.getByText('Coach was rude'))
    await userEvent.click(page.getByText('Coach was rude'))
    await userEvent.click(page.getByText('Yes', { exact: true }))
    await userEvent.click(page.getByText('Profanity'))
    await userEvent.click(page.getByText('No', { exact: true }))
    await userEvent.click(page.getByText('Yes', { exact: true }))
    await userEvent.fill(page.getByRole('textbox'), '  hello  ')

    await userEvent.click(submitButton())
    await flushPromises()

    expect(NetworkService.submitSurvey).toHaveBeenCalledExactlyOnceWith({
      surveyId: 33,
      surveyTypeId: 2,
      sessionId: 'session-id',
      volunteerFeedbackForStudent: null,
      submissions: [
        { questionId: 2, responseChoiceId: 20, openResponse: '' },
        { questionId: 3, responseChoiceId: 30, openResponse: '' },
        { questionId: 5, responseChoiceId: 50, openResponse: '' },
        { questionId: 9, responseChoiceId: null, openResponse: 'hello' },
      ],
    })
  })

  it('favorites the coach when the student answers yes after a high rating', async () => {
    NetworkService.getPostsessionSurvey.mockResolvedValueOnce({
      data: {
        survey: {
          surveyId: 33,
          surveyTypeId: 2,
          survey: [starGoalQuestion, favoriteQuestion],
        },
      },
    })
    mountFeedback()
    await flushPromises()
    await userEvent.click(goalStar(2))
    await userEvent.click(page.getByText('Yes', { exact: true }))

    await userEvent.click(submitButton())
    await flushPromises()

    expect(
      NetworkService.updateFavoriteVolunteerStatus
    ).toHaveBeenCalledExactlyOnceWith('coach-id', {
      isFavorite: true,
      sessionId: 'session-id',
    })
  })

  it('sends the student to the dashboard after a successful submit', async () => {
    mountFeedback()
    await flushPromises()
    await userEvent.click(page.getByText('Somewhat'))

    await userEvent.click(submitButton())
    await flushPromises()

    expect(mockedRouter.push).toHaveBeenCalledExactlyOnceWith('/dashboard')
  })

  describe.each(['student', 'volunteer'])('as a %s', (userType) => {
    const noSurveyCases = [
      { description: 'no survey', response: { data: {} } },
      {
        description: 'a survey with no questions',
        response: {
          data: { survey: { surveyId: 33, surveyTypeId: 2, survey: [] } },
        },
      },
    ]
    it.each(noSurveyCases)(
      'redirects to the dashboard when there is $description',
      async ({ response }) => {
        NetworkService.getPostsessionSurvey.mockResolvedValueOnce(response)
        mountFeedback(userType)
        await flushPromises()

        expect(mockedRouter.replace).toHaveBeenCalledExactlyOnceWith(
          '/dashboard'
        )
      }
    )

    it('shows the thank-you message without fetching the survey when feedback was already submitted', async () => {
      NetworkService.getPostsessionSurveyResponse.mockResolvedValueOnce({
        data: [{}],
      })
      mountFeedback(userType)
      await flushPromises()

      await expect
        .element(page.getByText('Thank you for your feedback!'))
        .toBeVisible()
      expect(mockedRouter.replace).not.toHaveBeenCalled()
      expect(NetworkService.getPostsessionSurvey).not.toHaveBeenCalled()
    })
  })
})
