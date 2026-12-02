export type {
  SubjectWithTopicPublic,
  AllSubjectsWithTopicsPublic,
  SubjectsResponse,
  TopicPublic,
  TopicsResponse,
} from '@upchieve/api-contracts/subjects'

export type Subject = {
  name: string
  displayName: string
  topicName: string
  topicDisplayName: string
  active: boolean
  displayOrder?: number
}

export type TopicSubjects = {
  name: string
  displayName: string
  subjects: Subject[]
}

export type SubjectWithTopic = Subject & {
  id: number
  topicId: number
  topicIconLink?: string | null
}

export type TopicWithSubjects = {
  topicId: number
  name: string
  displayName: string
  subjects: SubjectWithTopic[]
}
