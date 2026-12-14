import {
  enableAutoUnmount,
  flushPromises,
  mount,
  RouterLinkStub,
} from '@vue/test-utils'
import { useUserStore } from '@/stores/user'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import FeedbackView from '@/views/FeedbackView.vue'
import Loader from '@/components/Loader.vue'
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
import { networkErrorFromServer } from '../helpers/network-error'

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
        session: {
          id: 'session-id',
          _id: 'session-id',
          subTopic: 'algebraOne',
          volunteer: { _id: 'coach-id', firstName: 'Coach' },
          student: { firstName: 'Student' },
        },
      }),
    getPostsessionSurveyResponse: vi.fn(() => Promise.resolve([])),
    getPostsessionSurvey: vi.fn(() =>
      Promise.resolve({
        survey: { surveyId: 33, surveyTypeId: 2, survey: [caresQuestion] },
      })
    ),
    checkIsFavoriteVolunteer: vi.fn(() =>
      Promise.resolve({ isFavorite: false })
    ),
    getRemainingFavoriteVolunteers: vi.fn(() =>
      Promise.resolve({ remaining: 3 })
    ),
    submitSurvey: vi.fn(() => Promise.resolve()),
    updateFavoriteVolunteerStatus: vi.fn(() =>
      Promise.resolve({ isFavorite: true })
    ),
  },
}))

describe('FeedbackView', () => {
  enableAutoUnmount(afterEach)

  beforeEach(() => {
    vi.clearAllMocks()
  })

  const submitButton = () => page.getByRole('button', { name: 'Submit' })
  const goalStar = (index: number) =>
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
      vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
        survey: { surveyId: 33, surveyTypeId: 2, survey: [question] },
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
      vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
        survey: { surveyId: 33, surveyTypeId: 2, survey: questions },
      })
      mountFeedback()
      await flushPromises()
      await expect.element(revealed()).not.toBeInTheDocument()

      await userEvent.click(click())

      await expect.element(revealed()).toBeInTheDocument()
    }
  )

  it('keeps the favorite-coach radios hidden after a high rating when no favorites remain', async () => {
    vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
      survey: {
        surveyId: 33,
        surveyTypeId: 2,
        survey: [starGoalQuestion, favoriteQuestion],
      },
    })
    vi.mocked(
      NetworkService.getRemainingFavoriteVolunteers
    ).mockResolvedValueOnce({
      remaining: 0,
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
    vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
      survey: {
        surveyId: 33,
        surveyTypeId: 2,
        survey: [safetyQuestion, guidelineQuestion],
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
    vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
      survey: {
        surveyId: 33,
        surveyTypeId: 2,
        survey: [starGoalQuestion, sorryToHearQuestion],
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

  // Each case stays at a few clicks: under full-suite load a single click can
  // take seconds, and every action shares the test's 15s budget.
  const submitCases = [
    {
      description:
        'submits each selected what-went-wrong chip as its own answer',
      questions: [starGoalQuestion, sorryToHearQuestion],
      answer: async () => {
        await userEvent.click(goalStar(0))
        await userEvent.click(page.getByText('Coach was late'))
        await userEvent.click(page.getByText('Coach was rude'))
      },
      submissions: [
        { questionId: 2, responseChoiceId: 20, openResponse: '' },
        { questionId: 3, responseChoiceId: 30, openResponse: '' },
        { questionId: 3, responseChoiceId: 31, openResponse: '' },
      ],
    },
    {
      description: 'drops a what-went-wrong chip clicked a second time',
      questions: [starGoalQuestion, sorryToHearQuestion],
      answer: async () => {
        await userEvent.click(goalStar(0))
        await userEvent.click(page.getByText('Coach was rude'))
        await userEvent.click(page.getByText('Coach was rude'))
      },
      submissions: [{ questionId: 2, responseChoiceId: 20, openResponse: '' }],
    },
    {
      description:
        'drops the guideline answers once the safety answer changes to no',
      questions: [safetyQuestion, guidelineQuestion],
      answer: async () => {
        await userEvent.click(page.getByText('Yes', { exact: true }))
        await userEvent.click(page.getByText('Profanity'))
        await userEvent.click(page.getByText('No', { exact: true }))
        await userEvent.click(page.getByText('Yes', { exact: true }))
      },
      submissions: [{ questionId: 5, responseChoiceId: 50, openResponse: '' }],
    },
    {
      description:
        'submits the trimmed free response and skips unanswered questions',
      questions: [safetyQuestion, openFeedbackQuestion],
      answer: () => userEvent.fill(page.getByRole('textbox'), '  hello  '),
      submissions: [
        { questionId: 9, responseChoiceId: null, openResponse: 'hello' },
      ],
    },
  ]
  it.each(submitCases)(
    '$description',
    async ({ questions, answer, submissions }) => {
      vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
        survey: { surveyId: 33, surveyTypeId: 2, survey: questions },
      })
      mountFeedback()
      await flushPromises()
      await answer()

      await userEvent.click(submitButton())
      await flushPromises()

      expect(NetworkService.submitSurvey).toHaveBeenCalledExactlyOnceWith({
        surveyId: 33,
        surveyTypeId: 2,
        sessionId: 'session-id',
        volunteerFeedbackForStudent: null,
        submissions,
      })
    }
  )

  it('favorites the coach when the student answers yes after a high rating', async () => {
    vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
      survey: {
        surveyId: 33,
        surveyTypeId: 2,
        survey: [starGoalQuestion, favoriteQuestion],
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

  it.each([500, 422])(
    'shows a generic error and stays on the form when the save fails with %s',
    async (status) => {
      vi.mocked(NetworkService.submitSurvey).mockRejectedValueOnce(
        networkErrorFromServer(status, { err: 'server detail' })
      )
      const wrapper = mountFeedback()
      await flushPromises()
      await userEvent.click(page.getByText('Somewhat'))

      await userEvent.click(submitButton())
      await flushPromises()

      await expect
        .element(page.getByText('There was an error sending your feedback'))
        .toBeVisible()
      expect(page.getByText('server detail').elements()).toHaveLength(0)
      expect(wrapper.findComponent(Loader).exists()).toBe(false)
      expect(mockedRouter.push).not.toHaveBeenCalled()
    }
  )

  it('sends the student to the dashboard when only favoriting the coach fails', async () => {
    vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce({
      survey: {
        surveyId: 33,
        surveyTypeId: 2,
        survey: [starGoalQuestion, favoriteQuestion],
      },
    })
    vi.mocked(
      NetworkService.updateFavoriteVolunteerStatus
    ).mockRejectedValueOnce(networkErrorFromServer(500, { err: 'boom' }))
    mountFeedback()
    await flushPromises()
    await userEvent.click(goalStar(2))
    await userEvent.click(page.getByText('Yes', { exact: true }))

    await userEvent.click(submitButton())
    await flushPromises()

    expect(mockedRouter.push).toHaveBeenCalledExactlyOnceWith('/dashboard')
  })

  describe.each(['student', 'volunteer'])('as a %s', (userType) => {
    const noSurveyCases = [
      { description: 'no survey', response: { survey: undefined } },
      {
        description: 'a survey with no questions',
        response: { survey: { surveyId: 33, surveyTypeId: 2, survey: [] } },
      },
    ]
    it.each(noSurveyCases)(
      'redirects to the dashboard when there is $description',
      async ({ response }) => {
        vi.mocked(NetworkService.getPostsessionSurvey).mockResolvedValueOnce(
          response
        )
        mountFeedback(userType)
        await flushPromises()

        expect(mockedRouter.replace).toHaveBeenCalledExactlyOnceWith(
          '/dashboard'
        )
      }
    )

    it('shows the thank-you message without fetching the survey when feedback was already submitted', async () => {
      vi.mocked(
        NetworkService.getPostsessionSurveyResponse
      ).mockResolvedValueOnce([
        {
          userRole: userType,
          questionText: 'How much do you care?',
          displayLabel: 'Cares',
          displayOrder: 1,
          score: 3,
        },
      ])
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
