import { page } from '@vitest/browser/context'
import type { SurveyQuestionDefinition } from '@/services/SurveyService'

export const caresQuestion: SurveyQuestionDefinition = {
  questionId: 75,
  questionText: "I feel like someone cares about how I'm doing academically",
  displayPriority: 20,
  questionType: 'multiple choice',
  display: 'scale',
  responses: [
    'Not at all',
    'Sorta but not really',
    'Somewhat',
    'Mostly',
    'A lot',
  ].map((responseText, i) => ({
    responseId: 100 + i,
    responseText,
    responseDisplayPriority: i,
    // As in prod, where these choice rows are shared with the goal question's stars.
    responseDisplayImage: 'https://cdn.upchieve.org/site-images/star.svg',
  })),
}

export const goalQuestion: SurveyQuestionDefinition = {
  questionId: 1,
  questionText: "What is your primary goal for today's session?",
  displayPriority: 10,
  questionType: 'multiple choice',
  responses: [
    {
      responseId: 1,
      responseText: 'Solve a specific question',
      responseDisplayPriority: 1,
    },
  ],
}

const yesNo = (base: number) =>
  ['Yes', 'No'].map((responseText, i) => ({
    responseId: base + i,
    responseText,
    responseDisplayPriority: i + 1,
  }))

export const starGoalQuestion: SurveyQuestionDefinition = {
  questionId: 2,
  questionText: 'Your goal for this session was to solve a problem',
  displayPriority: 30,
  questionType: 'multiple choice',
  responses: ['Not at all', 'Somewhat', 'A lot'].map((responseText, i) => ({
    responseId: 20 + i,
    responseText,
    responseDisplayPriority: i + 1,
    responseDisplayImage: 'https://cdn.upchieve.org/site-images/star.svg',
  })),
}

export const sorryToHearQuestion: SurveyQuestionDefinition = {
  questionId: 3,
  questionText: 'Sorry to hear that. What went wrong?',
  displayPriority: 40,
  questionType: 'multiple choice',
  responses: [
    { responseId: 30, responseText: 'Coach was late' },
    { responseId: 31, responseText: 'Coach was rude' },
  ],
}

export const safetyQuestion: SurveyQuestionDefinition = {
  questionId: 5,
  questionText: 'Were there any student safety concerns?',
  displayPriority: 50,
  questionType: 'multiple choice',
  responses: yesNo(50),
}

export const favoriteQuestion: SurveyQuestionDefinition = {
  questionId: 4,
  questionText: 'Would you like to favorite your coach?',
  displayPriority: 45,
  questionType: 'multiple choice',
  responses: yesNo(40),
}

export const guidelineQuestion: SurveyQuestionDefinition = {
  questionId: 6,
  questionText: 'Please select all that apply',
  displayPriority: 60,
  questionType: 'multiple choice',
  responses: [
    { responseId: 60, responseText: 'Profanity' },
    { responseId: 61, responseText: 'Off topic' },
  ],
}

export const openFeedbackQuestion: SurveyQuestionDefinition = {
  questionId: 9,
  questionText:
    'This can be about the web app, the student you helped, technical issues, etc.',
  displayPriority: 90,
  questionType: 'free response',
  responses: [],
}

export const caresChoices = () =>
  page
    .getByRole('radiogroup', { name: caresQuestion.questionText, exact: true })
    .getByRole('radio')
