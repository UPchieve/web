import type { TRAINING } from '@/constants/training'
import type { ISODateString } from '@/types/shared'

export type TrainingCourseProgressDataPublic = {
  complete: boolean
  progress: number
  completedMaterials: string[]
}

export type TrainingCoursesPublic = {
  [TRAINING.UPCHIEVE_101]: TrainingCourseProgressDataPublic
  [TRAINING.UPCHIEVE_TRAINING]?: TrainingCourseProgressDataPublic
}

export type TrainingItemPublic = {
  key: string
  displayName: string
  active?: boolean
}

export type TrainingItemWithOrderPublic = TrainingItemPublic & {
  order: number
}

export type TrainingRowPublic = TrainingItemWithOrderPublic & {
  subjectsIncluded: TrainingItemWithOrderPublic[]
}

export type TrainingPerTopicPublic = {
  training: TrainingItemPublic[]
  certifications: TrainingRowPublic[]
  additionalSubjects: TrainingRowPublic[]
  computedSubjects?: TrainingRowPublic[]
}

export type TrainingViewPublic = {
  subjectTypes: TrainingItemWithOrderPublic[]
} & {
  [topicName: string]: TrainingPerTopicPublic
}

export type TrainingResponse = {
  training: TrainingViewPublic
}

export type LetterChoice = string
export type AnswerMap = Record<number, LetterChoice>

export type AnswerChoice = {
  txt: string
  val: LetterChoice
}

export type QuestionPublic = {
  _id?: number
  id: number
  questionText: string
  possibleAnswers: AnswerChoice[]
  correctAnswer: LetterChoice
  category: string
  subcategory: string
  imageSrc?: string
  createdAt: ISODateString
}

export type QuestionsResponse = {
  msg: 'Questions retrieved from database'
  questions: QuestionPublic[]
}

export type QuizScoreResponse = {
  msg: 'Score calculated and saved'
  tries: number
  passed: boolean
  score: number
  idCorrectAnswerMap: AnswerMap
  isTrainingSubject: boolean
}

export type ReviewMaterialPublic = {
  category: string
  title: string
  pdf: string
  image: string
}

export type TrainingCourseMaterialPublic = {
  name: string
  description?: string
  materialKey: string
  isCompleted: boolean
  isRequired: boolean
  type: 'video' | 'document' | 'link' | 'resources' | 'other'
  resourceId?: string
  linkUrl?: string
  links?: { displayName: string; url: string }[]
  videoPDF?: string
  linkLabel?: string
}

export type TrainingCourseModulePublic = {
  name: string
  key?: string
  materials: TrainingCourseMaterialPublic[]
  quizKey?: string
}

export type TrainingCourseWithUserProgressPublic = {
  name: string
  courseKey: string
  description: string
  modules: TrainingCourseModulePublic[]
  requiredCertifications: string[]
  quizKey?: string
  quizName?: string
  progress: number
  isComplete: boolean
  completedMaterials: string[]
}

export type TrainingCourseResponse = {
  course: TrainingCourseWithUserProgressPublic
}

export type UserTrainingCourseProgressUpdatePublic = {
  progress: number
  isComplete: boolean
  completedMaterialKeys: string[]
}
