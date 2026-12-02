import type { AnswerChoice, LetterChoice } from '@/types/training'
import type {
  AnswerMap,
  TrainingCourseModulePublic,
  TrainingCourseWithUserProgressPublic,
} from '@upchieve/api-contracts/training'

export enum UpchieveTrainingCourseKeyEnum {
  CURRENT = 'upchieveTraining',
  LEGACY = 'upchieve101',
}

export type UpchieveTrainingCourse = TrainingCourseWithUserProgressPublic

export type UpchieveTrainingCourseModule = TrainingCourseModulePublic

export type UpchieveTrainingMaterial = {
  name: string
  materialKey: string
  isRequired: boolean
}

// The legacy training had multiple materials per module, but the new one has a single material.
export type SimplifiedUpchieveTrainingModule = {
  name: string
  key?: string
  material: UpchieveTrainingMaterial
}

export type { AnswerChoice }

export type QuizQuestion = {
  id: number
  questionText: string
  correctAnswer: LetterChoice
  category: string
  subcategory: string
  possibleAnswers: AnswerChoice[]
}

export type QuizResults = {
  didPass: boolean
  numCorrect: number
  answerKey: AnswerMap
  tries: number
}
