import { QUESTION_TYPES } from '@/consts'
import type { SurveyQuestionDefinition } from '@/services/SurveyService'

type Question = Pick<SurveyQuestionDefinition, 'questionText' | 'questionType'>

export function titleId(
  questionInfo: Pick<SurveyQuestionDefinition, 'questionId'>
) {
  return `question-title-${questionInfo.questionId}`
}

// questionType here is the display type from getQuestionDisplayType, not the survey's raw one
export function radioGroupAttrs(
  questionInfo: Pick<SurveyQuestionDefinition, 'questionId' | 'questionType'>
) {
  return questionInfo.questionType === 'number-rating'
    ? { role: 'radiogroup', 'aria-labelledby': titleId(questionInfo) }
    : {}
}

export function getQuestionDisplayType(question: Question) {
  if (question.questionType === QUESTION_TYPES.multipleChoice) {
    if (question.questionText.startsWith('How do you think')) {
      return 'emoji'
    } else if (isLowRatingQuestion(question)) {
      return 'chip'
    } else if (isStarRankingQuestion(question)) {
      return 'star'
    } else if (
      isHighRatingQuestion(question) ||
      isIssuePresentQuestion(question)
    ) {
      return 'radio'
    } else if (isGuidelineIssueListQuestion(question)) {
      return 'checkbox'
    } else if (isNumericalRatingQuestion(question)) {
      return 'number-rating'
    }
  }
  return question.questionType
}

export function getQuestionSectionHeader(
  question: Question,
  isVolunteer: boolean
) {
  if (question.questionType === QUESTION_TYPES.multipleChoice) {
    if (question.questionText.startsWith('How do you think')) {
      return "Student's Feelings"
    } else if (isStarRankingQuestion(question)) {
      return isVolunteer ? "Student's Progress" : 'Your Goal'
    } else if (isIssuePresentQuestion(question)) {
      return 'Your Concerns'
    } else if (isHowSupportiveQuestion(question)) {
      return 'Your Coach'
    } else if (isAcademicJourneyQuestion(question)) {
      return 'Your Academic Journey'
    }
  }
  if (question.questionType === QUESTION_TYPES.freeResponse) {
    if (isOpenFeedbackQuestion(question)) {
      return 'Your Thoughts'
    }
  }
  return undefined
}

export function isRowOfImages(question: Pick<Question, 'questionType'>) {
  return question.questionType === 'emoji' || question.questionType === 'star'
}

export function isStarRankingQuestion(question: Question) {
  return (
    question.questionText.startsWith('Your goal for this session') ||
    question.questionText.endsWith('achieve their goal?')
  )
}

export function isGuidelineIssueListQuestion(question: Question) {
  return question.questionText.startsWith('Please select all that apply')
}

export function isIssuePresentQuestion(question: Question) {
  return question.questionText.startsWith('Were there any student safety')
}

export function isHowSupportiveQuestion(question: Question) {
  return question.questionText.startsWith('Overall, how supportive')
}

export function isOpenFeedbackQuestion(question: Question) {
  return (
    question.questionText.startsWith(
      'This can be about the web app, the student you helped, technical issues, etc.'
    ) ||
    question.questionText.startsWith(
      'This can be about the web app, the Academic Coach who helped you, the services UPchieve offers, etc.'
    )
  )
}

export function isConfidenceQuestion(question: Question) {
  return question.questionText.startsWith(
    'How confident are you right now that you can solve problems like the one you worked on today'
  )
}

export function isHowFarInSchoolQuestion(question: Question) {
  return question.questionText.startsWith(
    'How far in school do you think you will get?'
  )
}

export function isSomeoneCaresAcademicallyQuestion(question: Question) {
  return question.questionText.startsWith(
    `I feel like someone cares about how I'm doing academically`
  )
}

export function belongToCommunityQuestion(question: Question) {
  return question.questionText.startsWith(`I feel like I belong to the`)
}

export function acceptedToCollegeQuestion(question: Question) {
  return question.questionText.startsWith(
    `I can get accepted to a 4-year college/university`
  )
}

export function belongInCollegeQuestion(question: Question) {
  return question.questionText.startsWith(
    `I belong at a 4-year college/university`
  )
}

export function canEarnADegreeQuestion(question: Question) {
  return question.questionText.startsWith(`I can earn a 4-year degree`)
}

export function isAcademicJourneyQuestion(question: Question) {
  return (
    isConfidenceQuestion(question) ||
    isSomeoneCaresAcademicallyQuestion(question) ||
    belongToCommunityQuestion(question) ||
    acceptedToCollegeQuestion(question) ||
    belongInCollegeQuestion(question) ||
    canEarnADegreeQuestion(question)
  )
}

export function isNumericalRatingQuestion(question: Question) {
  return (
    isHowSupportiveQuestion(question) ||
    question.questionText.startsWith('Overall, how much did your coach') ||
    question.questionText.startsWith(
      `During today's session, I felt like someone who can succeed in`
    ) ||
    question.questionText.startsWith(
      `After this session, I want to keep working on`
    ) ||
    isConfidenceQuestion(question) ||
    isAcademicJourneyQuestion(question)
  )
}

export function isHighRatingQuestion(question: Question) {
  return question.questionText.startsWith(
    'Would you like to favorite your coach'
  )
}

export function isHighRatingResponse(responseText: string) {
  return (
    responseText === "I'm def closer to my goal" ||
    responseText === 'GOAL ACHIEVED' ||
    responseText === 'Mostly' ||
    responseText === 'A lot'
  )
}

export function isLowRatingQuestion(question: Question) {
  return question.questionText.startsWith('Sorry to hear that')
}

export function isLowRatingResponse(responseText: string) {
  return (
    responseText === 'Not at all' || responseText === 'Sorta but not really'
  )
}
