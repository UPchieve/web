import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { backOff } from 'exponential-backoff'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import type { Subject } from '@/types/subjects'

type SubjectRecord = Subject & {
  id: number
  topicId: number
  topicIconLink: string
  topicDashboardOrder?: number
  subtopics?: Record<string, unknown>
  isComputedUnlock?: boolean
  unlockQuizName?: string
}

type Topic = {
  id: number
  name: string
  displayName: string
  iconLink: string
}

type TrainingCertification = { key: string; active: boolean }
type TrainingEntry = { certifications?: TrainingCertification[] }
type TrainingState = Record<string, any>

type TopicCard = {
  topic: string
  title: string
  subjects: Pick<
    SubjectRecord,
    'name' | 'id' | 'displayName' | 'displayOrder'
  >[]
  subtopics: string[]
  subtopicDisplayNames: Record<string, string>
  svg: string
  order?: number
  isTutoringCard: boolean
}

function generateTopicCards(
  subjects: Record<string, SubjectRecord>,
  isNotActiveFn: (subject: SubjectRecord) => boolean
) {
  const cards: TopicCard[] = []
  const topicCards: Record<string, TopicCard> = {}

  for (const subject of Object.values(subjects)) {
    const { topicName } = subject
    if (isNotActiveFn(subject)) continue
    if (!topicCards[topicName]) {
      topicCards[topicName] = {
        topic: subject.topicName,
        title: subject.topicDisplayName,
        subjects: [],
        subtopics: [],
        subtopicDisplayNames: {},
        svg: subject.topicIconLink,
        order: subject.topicDashboardOrder,
        isTutoringCard: true,
      }
    }
    topicCards[topicName].subjects.push({
      name: subject.name,
      id: subject.id,
      displayName: subject.displayName,
      displayOrder: subject.displayOrder,
    })
  }

  for (const topicData of Object.values(topicCards)) {
    topicData.subjects.sort(
      (a, b) => (a.displayOrder as number) - (b.displayOrder as number)
    )
    for (const subject of topicData.subjects) {
      topicData.subtopics.push(subject.name)
      topicData.subtopicDisplayNames[subject.name] = subject.displayName
    }
    cards.push(topicData)
  }
  cards.sort((a, b) => (a.order as number) - (b.order as number))

  return cards
}

export const useSubjectsStore = defineStore('subjects', () => {
  const subjects = ref<Record<string, SubjectRecord>>({})
  const topics = ref<Topic[]>([])
  const training = ref<TrainingState>({})
  const isFetchingSubjects = ref(false)
  const isFetchingTopics = ref(false)
  const isFetchingTraining = ref(false)
  const fetchingSubjectsError = ref(false)
  const fetchingTrainingError = ref(false)

  async function getSubjects() {
    try {
      isFetchingSubjects.value = true
      const response: any = await backOff(() => NetworkService.getSubjects())
      subjects.value = response.data.subjects
    } catch (err) {
      LoggerService.noticeError(err)
      fetchingSubjectsError.value = true
    } finally {
      isFetchingSubjects.value = false
    }
  }

  async function getTopics() {
    try {
      isFetchingTopics.value = true
      const response: any = await backOff(() => NetworkService.getTopics())
      topics.value = response.data.topics
    } catch (err) {
      LoggerService.noticeError(err)
    } finally {
      isFetchingTopics.value = false
    }
  }

  async function awaitTopics(): Promise<void> {
    return new Promise((resolve) => {
      if (topics.value.length) {
        resolve()
        return
      }
      const stop = watch(topics, (newTopics) => {
        if (newTopics.length) {
          stop()
          resolve()
        }
      })
    })
  }

  async function getTrainingSubjects() {
    try {
      isFetchingTraining.value = true
      const response: any = await backOff(() =>
        NetworkService.getTrainingSubjects()
      )
      training.value = response.data.training
    } catch (err) {
      LoggerService.noticeError(err)
      fetchingTrainingError.value = true
    } finally {
      isFetchingTraining.value = false
    }
  }

  const subjectsByTopics = computed(() => {
    const allSubjects = Object.values(subjects.value)
    return topics.value.map((t) => {
      return {
        topicId: t.id,
        topicName: t.displayName,
        subjects: allSubjects
          .filter((s) => s.topicId === t.id)
          // Boolean comparator never returns a negative, so this is not reliably sorted; kept to preserve the existing order
          .sort(
            ((a: SubjectRecord, b: SubjectRecord) =>
              a.displayName > b.displayName) as any
          ),
      }
    })
  })

  const subjectIconLinksBySubject = computed(() => {
    return Object.values(subjects.value).reduce<Record<string, string>>(
      (acc, subject) => {
        acc[subject.name] = subject.topicIconLink
        return acc
      },
      {}
    )
  })

  const sessionRequestableSubjectsByTopics = computed(() => {
    const rolledOutSubjects = useFeatureFlagsStore().subjectRequestRollout
    const requestable = Object.values(subjects.value).filter(
      (subject) => subject.active || rolledOutSubjects.includes(subject.name)
    )

    return topics.value
      .map((topic) => ({
        topicId: topic.id,
        name: topic.name,
        displayName: topic.displayName,
        subjects: requestable.filter((subject) => subject.topicId === topic.id),
      }))
      .filter((topic) => topic.subjects.length)
  })

  // TODO: remove in subjects-database-hydration flag cleanup
  const allSubtopics = computed(() => {
    let subtopicObj: Record<string, unknown> = {}

    for (const topic in subjects.value) {
      if (Object.prototype.hasOwnProperty.call(subjects.value, topic)) {
        subtopicObj = Object.assign(
          subtopicObj,
          subjects.value[topic].subtopics
        )
      }
    }

    return subtopicObj
  })

  const allSubtopicNames = computed(() => Object.keys(subjects.value))

  const topicIdToTopic = computed(() => {
    return topics.value.reduce<
      Record<number, { displayName: string; iconLink: string }>
    >((acc, topic) => {
      acc[topic.id] = {
        displayName: topic.displayName,
        iconLink: topic.iconLink,
      }
      return acc
    }, {})
  })

  const sessionRequestTopicCards = computed(() => {
    const requestableSubjects = Object.fromEntries(
      sessionRequestableSubjectsByTopics.value
        .flatMap((topic) => topic.subjects)
        .map((subject) => [subject.name, subject])
    )
    return generateTopicCards(requestableSubjects, () => false)
  })

  // Reshapes training data like `subjects` so generateTopicCards can consume it
  const reformatTrainingToSubjectsMap = computed(() => {
    const trainings = Object.values(training.value)
    const formatted: Record<string, SubjectRecord> = {}
    for (const t of trainings) {
      // `training` has other properties not directly related to certifications
      if (Array.isArray(t) || !t.certifications) continue
      const certData = t as TrainingEntry
      const quizzes = certData.certifications as TrainingCertification[]
      for (const quiz of quizzes) {
        const topic = subjects.value[quiz.key]?.topicName
        if (!topic) continue
        formatted[quiz.key] = {
          ...subjects.value[quiz.key],
          // `topic` is a string, so `.key` is undefined and the order is always undefined; kept to preserve existing behavior
          topicDashboardOrder: training.value.subjectTypes.find(
            (item: { key: string; trainingOrder?: number }) =>
              item.key === (topic as any).key
          )?.trainingOrder,
          active: quiz.active,
        }
      }
    }
    return formatted
  })

  const quizTopicCards = computed(() => {
    const rolledOutQuizzes = useFeatureFlagsStore().quizRollout
    return generateTopicCards(
      reformatTrainingToSubjectsMap.value,
      (quiz) => !quiz.active && !rolledOutQuizzes.includes(quiz.name)
    )
  })

  const activeTraining = computed(() => {
    const rolledOutQuizzes = useFeatureFlagsStore().quizRollout
    const active: TrainingState = {}
    for (const [key, quizData] of Object.entries(training.value)) {
      if (quizData.certifications?.length) {
        const activeQuizzes = (
          quizData.certifications as TrainingCertification[]
        ).filter(
          (quiz) =>
            quiz.active || (!quiz.active && rolledOutQuizzes.includes(quiz.key))
        )
        active[key] = { ...quizData, certifications: activeQuizzes }
      } else if (Array.isArray(quizData)) active[key] = [...quizData]
    }
    return active
  })

  const isComputedUnlockSubject = computed(() => (subject: string) => {
    return subjects.value[subject].isComputedUnlock
  })

  const quizSubjectToUnlock = computed(() => (subject: string) => {
    return subjects.value[subject]?.unlockQuizName || subject
  })

  const subjectsById = computed(() => {
    return Object.values(subjects.value).reduce<Record<number, SubjectRecord>>(
      (acc, subject) => {
        acc[subject.id] = subject
        return acc
      },
      {}
    )
  })

  return {
    subjects,
    topics,
    training,
    isFetchingSubjects,
    isFetchingTopics,
    isFetchingTraining,
    fetchingSubjectsError,
    fetchingTrainingError,
    getSubjects,
    getTopics,
    awaitTopics,
    getTrainingSubjects,
    subjectsByTopics,
    subjectIconLinksBySubject,
    sessionRequestableSubjectsByTopics,
    allSubtopics,
    allSubtopicNames,
    topicIdToTopic,
    sessionRequestTopicCards,
    quizTopicCards,
    reformatTrainingToSubjectsMap,
    activeTraining,
    isComputedUnlockSubject,
    quizSubjectToUnlock,
    subjectsById,
  }
})
