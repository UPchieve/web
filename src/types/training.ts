export type {
  TrainingItemPublic,
  TrainingItemWithOrderPublic,
  TrainingRowPublic,
  TrainingPerTopicPublic,
  TrainingViewPublic,
  TrainingResponse,
} from '@upchieve/api-contracts/subjects'

export type LetterChoice = string

export type AnswerChoice = {
  txt: string
  val: LetterChoice
}
