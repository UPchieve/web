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

export type SubjectWithTopicPublic = {
  name: string
  id: number
  displayOrder: number
  displayName: string
  active: boolean
  topicId: number
  topicName: string
  topicDisplayName: string
  topicDashboardOrder: number
  isComputedUnlock: boolean
  topicIconLink?: string
  topicColor?: string
  unlockQuizName?: string
}

export type AllSubjectsWithTopicsPublic = {
  [subject: string]: SubjectWithTopicPublic
}

export type SubjectsResponse = {
  subjects: AllSubjectsWithTopicsPublic
}

export type TopicPublic = {
  id: number
  name: string
  displayName: string
  iconLink?: string
  dashboardOrder: number
  trainingOrder: number
}

export type TopicsResponse = {
  topics: TopicPublic[]
}
