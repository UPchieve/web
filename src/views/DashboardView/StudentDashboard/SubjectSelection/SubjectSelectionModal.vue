<template>
  <div class="SubjectSelectionModal">
    <div v-if="showSurvey" class="presession-survey-container">
      <presession-survey
        v-on:survey-completed="onSurveyCompleted"
        :subject="selectedSubtopic"
        :surveyDefinition="volunteerSurveys[selectedSubtopic]"
        :hasSubjectSelection="!!modalData.volunteerSubjects"
        @back-to-subject="showSurvey = false"
      />
    </div>
    <request-coach-subject-modal
      v-else-if="modalData.volunteerSubjects"
      :subjects="modalData.volunteerSubjects"
      :volunteerName="modalData.volunteerName"
      :isVolunteerOffline="modalData.isVolunteerOffline"
      :selectedSubject="selectedSubtopic"
      :totalSteps="requestTotalSteps"
      :isLoading="isLoadingSurvey"
      :onSelect="selectCoachSubject"
    />
    <div v-else>
      <component
        v-if="!mobileMode && typeof modalData.svg === 'object'"
        :is="modalData.svg"
        class="icon"
      />
      <img
        v-else-if="!mobileMode && typeof modalData.svg === 'string'"
        :src="modalData.svg"
        :alt="`${modalData.title} icon`"
        class="icon"
      />

      <h1 class="SubjectSelectionModal-title">{{ title }}</h1>
      <h2 v-if="!mobileMode" class="SubjectSelectionModal-subtitle">
        {{ modalData.subtitle }}
      </h2>

      <div class="SubjectSelectionModal-subtopics">
        <div
          v-for="(subtopic, index) in modalData.subtopics"
          v-bind:key="index"
          class="SubjectSelectionModal-subtopic"
          :class="{
            'SubjectSelectionModal-subtopic--selected':
              subtopic === selectedSubtopic,
          }"
          @click="setSelectedSubtopic(subtopic)"
        >
          <p class="SubjectSelectionModal-subtopic-title">
            {{ modalData.subtopicDisplayNames?.[subtopic] || subtopic }}
          </p>
          <large-button
            v-if="mobileMode"
            :data-testid="`start-session-${subtopic}`"
            primary
            @click="handleMobileStart(subtopic)"
            >{{ modalData.acceptText }}</large-button
          >
        </div>
      </div>
    </div>
    <p v-if="surveyError" role="alert">{{ surveyError }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import type { SurveyQueryResponsePublic } from '@upchieve/api-contracts/surveys'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { startSession } from '@/utils/session'
import LargeButton from '@/components/LargeButton.vue'
import PresessionSurvey from './PresessionSurvey.vue'
import { quizRoute } from '@/utils/quiz-route'
import RequestCoachSubjectModal from '@/components/RequestCoachSubjectModal.vue'
import NetworkService from '@/services/NetworkService'
import LoggerService from '@/services/LoggerService'
import type { Subject } from '@/types/subjects'

interface SubjectSelectionBaseData {
  topic?: string
  title?: string
  subtitle?: string
  acceptText?: string
  svg?: string | Component
  subtopics?: string[]
  subtopicDisplayNames?: Record<string, string>
  preSelectedSubtopic?: string
  trainingSelect?: boolean
  sessionArgs?: Record<string, unknown>
  isVolunteerOffline?: boolean
  onSubjectSelected?: (subjectName: string) => void
}

type SubjectSelectionModalData =
  | (SubjectSelectionBaseData & {
      volunteerSubjects?: undefined
      volunteerName?: string
    })
  | (SubjectSelectionBaseData & {
      volunteerSubjects: Subject[]
      volunteerName: string
    })

/**
 *
 * TODO:  Refactor this modal to better handle different use cases.
 *        It currently serves subject selection on the student dashboard,
 *        which prompts the pre-session survey.
 *        It also serves as a modal for volunteers to start a quiz
 *
 */
const props = defineProps<{
  modalData: SubjectSelectionModalData
}>()

const emit = defineEmits<{
  'enable-accept': [enabled: boolean]
}>()

const router = useRouter()
const { isAsyncEssayReviewEnabled } = storeToRefs(useFeatureFlagsStore())
const { mobileMode } = storeToRefs(useAppStore())
const { show: showAppModal } = useAppModalStore()

const selectedSubtopic = ref(props.modalData.preSelectedSubtopic || '')
const showSurvey = ref(props.modalData.preSelectedSubtopic ? true : false)
const volunteerSurveys = ref<Record<string, SurveyQueryResponsePublic>>({})
const isLoadingSurvey = ref(false)
const surveyError = ref('')

const requestTotalSteps = computed(() => {
  const subjectName =
    selectedSubtopic.value || props.modalData.volunteerSubjects?.[0]?.name
  if (!subjectName) return 0
  const survey = volunteerSurveys.value[subjectName]
  if (!survey) return 0
  return survey.survey.length + 1
})

const selectedTopic = computed(() => {
  if (props.modalData.volunteerSubjects) {
    return props.modalData.volunteerSubjects.find(
      (subject) => subject.name === selectedSubtopic.value
    )?.topicName
  }
  return props.modalData.topic
})

const title = computed(() => {
  if (props.modalData.title)
    return `Choose a${startsWithVowel(props.modalData.title) ? 'n' : ''} ${
      props.modalData.title
    } subject`
  return ''
})

const shouldShowEssayHelpModal = computed(
  () =>
    isAsyncEssayReviewEnabled.value &&
    ['applicationEssays', 'collegeList'].includes(selectedSubtopic.value)
)

onMounted(() => {
  // when mounted, skip the presession survey for certain topics
  // or show the presession survey for the rest of them
  onAccept()
  if (props.modalData.volunteerSubjects?.length) {
    loadVolunteerSurvey(props.modalData.volunteerSubjects[0].name)
  }
})

function setSelectedSubtopic(subject: string) {
  selectedSubtopic.value = subject
  emit('enable-accept', subject !== '')
}

function handleMobileStart(subject: string) {
  setSelectedSubtopic(subject)
  onAccept()
}

function onAccept() {
  if (selectedSubtopic.value === '') return
  else if (props.modalData.trainingSelect) handleTrainingRedirect()
  else if (shouldShowEssayHelpModal.value) {
    showAppModal({
      component: 'EssayHelpModal',
      data: {
        backText: 'Dashboard',
        showTemplateButtons: false,
        topic: selectedTopic.value,
        subject: selectedSubtopic.value,
        sessionArgs: props.modalData.sessionArgs,
        svg: props.modalData.svg,
      },
    })
  } else showSurvey.value = true
}

function onSurveyCompleted() {
  const queryParams = Object.prototype.hasOwnProperty.call(
    props.modalData,
    'sessionArgs'
  )
    ? props.modalData.sessionArgs
    : undefined
  startSession(
    router,
    selectedTopic.value ?? '',
    selectedSubtopic.value,
    queryParams
  )
}

function startsWithVowel(word: string) {
  return /[AEIOUaeiou]/i.test(word[0])
}

async function selectCoachSubject(subjectName: string) {
  const survey = await loadVolunteerSurvey(subjectName)
  if (!survey) return
  setSelectedSubtopic(subjectName)
  if (props.modalData.onSubjectSelected) {
    props.modalData.onSubjectSelected(subjectName)
  }
  onAccept()
}

async function loadVolunteerSurvey(subjectName: string) {
  if (volunteerSurveys.value[subjectName]) {
    return volunteerSurveys.value[subjectName]
  }

  isLoadingSurvey.value = true
  surveyError.value = ''
  try {
    const response = await NetworkService.getPresessionSurvey(subjectName)
    volunteerSurveys.value[subjectName] = response.data
    return response.data
  } catch (err) {
    LoggerService.noticeError(err)
    surveyError.value = `Couldn't load the form. Please try again.`
  } finally {
    isLoadingSurvey.value = false
  }
}

function handleTrainingRedirect() {
  router.push(quizRoute(selectedSubtopic.value))
}

defineExpose({ onAccept })
</script>

<style lang="scss" scoped>
h1,
h2,
p {
  margin: 0;
  padding: 0;
}

.icon {
  align-self: center;
}

.SubjectSelectionModal {
  @include flex-container(column);
  @include child-spacing(top, 24px);
  @include breakpoint-above('medium') {
    @include child-spacing(top, 16px);
  }
  overflow: auto;
}

.SubjectSelectionModal-title {
  @include font-category('display-small');
  margin-bottom: 1em;
  @include breakpoint-above('medium') {
    margin-top: 24px;
    margin-bottom: 0;
  }
}

.SubjectSelectionModal-subtitle {
  @include font-category('body');
  color: $c-secondary-grey;
}

.SubjectSelectionModal-subtopics {
  @include flex-container(column);
  @include child-spacing(top, 16px);

  @include breakpoint-above('medium') {
    @include child-spacing(top, 0);

    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: auto;
    grid-gap: 24px;

    margin: 40px 0;
  }
}

.SubjectSelectionModal-subtopic {
  @include flex-container(row, space-between, center);
  @include child-spacing(left, 16px);
  @include font-category('button');

  border: 1px solid $c-border-grey;
  border-radius: 8px;
  padding: 20px 24px;

  @include breakpoint-below('tiny') {
    @include flex-container(column, center, center);
    @include child-spacing(left, 0);
    @include child-spacing(top, 16px);
  }

  @include breakpoint-above('medium') {
    color: $c-secondary-grey;
    cursor: pointer;
    border-radius: 4px;
    justify-content: center;
    padding: 10px;
    font-size: 15px;

    &--selected {
      border-color: $c-success-green;
      color: $c-success-green;
    }
  }
}

.presession-survey-container {
  width: 100%;
  background: #fff;
  border-radius: 22px;
}
</style>
