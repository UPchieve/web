<template>
  <div class="welcome-page" v-if="!hasCertification">
    <div class="welcome-page-card">
      <div class="welcome-page-card-content">
        <div class="welcome-page-title-container">
          <h1 class="welcome-page-title">Hi, {{ user.firstname }} 👋</h1>
        </div>
        <div>
          <p class="welcome-page-description">We're so glad you're here!</p>
          <p class="welcome-page-description">
            Let's get certified to tutor! Pass a short quiz in your favorite
            subject.
          </p>
          <p class="welcome-page-description">(Unlimited attempts! 😊)</p>
          <div class="welcome-page-topic-grid">
            <topic-chip
              v-for="(card, index) in topicCards"
              v-bind:key="index"
              :title="card.title"
              :svg="card.svg"
              :totalSubjects="card.subtopics.length"
              class="welcome-page-topic-chip"
              @click="() => handleTopicClick(card)"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
import { useSessionStore } from '@/stores/session'
import TopicChip from '@/components/TopicChip.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS, VERIFICATION_METHOD } from '@/consts'

const subjectsStore = useSubjectsStore()
const { training, quizTopicCards: topicCards } = storeToRefs(subjectsStore)
const { getTrainingSubjects } = subjectsStore
const {
  user,
  hasASubjectCertification: hasCertification,
  isStudentVolunteer,
} = storeToRefs(useUserStore())
const { show: showAppModal } = useAppModalStore()
const { firstDashboardVisit } = useSessionStore()

type TopicCard = (typeof topicCards.value)[number]

if (localStorage.getItem('isSSOSignUpRedirect')) {
  AnalyticsService.registerVolunteer(user.value)
  AnalyticsService.captureEvent(EVENTS.ACCOUNT_VERIFIED, {
    verificationMethod: VERIFICATION_METHOD.EMAIL,
  })
  localStorage.removeItem('isSSOSignUpRedirect')
  firstDashboardVisit(true)
}

if (Object.entries(training.value).length === 0) getTrainingSubjects()

function handleTopicClick(topicCard: TopicCard) {
  if (isStudentVolunteer.value)
    AnalyticsService.captureEvent(EVENTS.ROLE_SWITCHING_USER_SELECTED_SUBJECT)
  showAppModal({
    component: 'SubjectSelectionModal',
    data: {
      backText: 'Back',
      acceptText: 'Start quiz',
      topic: topicCard.topic,
      title: topicCard.title,
      subtopics: topicCard.subtopics,
      subtopicDisplayNames: topicCard.subtopicDisplayNames,
      svg: topicCard.svg,
      trainingSelect: true,
      subtitle: 'Choose a subject to take a short quiz in.',
    },
  })
}
</script>

<style lang="scss" scoped>
.welcome-page {
  @include flex-container(column, initial, center);
  background-color: $upchieve-white;
  height: 100%;

  &-card {
    @include flex-container(column, initial, center);
    background-color: $upchieve-white;

    @include breakpoint-above('small') {
      margin-top: 6em;
      width: 80%;
      border-radius: 2em;
    }

    @include breakpoint-above('medium') {
      width: 90%;
    }

    @include breakpoint-above('huge') {
      width: 80%;
    }

    @include breakpoint-above('massive') {
      width: 50%;
    }
  }

  &-card-content {
    margin: 5em 0;
    width: 80%;

    @include breakpoint-above('small') {
      width: 100%;
    }
  }

  &-title-container {
    margin-bottom: 2em;
  }

  &-title {
    @include font-category('display-small');
  }

  &-subtitle {
    @include font-category('body');
    color: $c-secondary-grey;
  }

  &-btn {
    width: 100%;
    margin-top: 1.5em;
  }

  &-topic-grid {
    margin-top: 2em;
    display: grid;
    grid-template-columns: 1fr;
    grid-row-gap: 1ch;
    grid-column-gap: 1.5em;
    justify-content: space-between;

    @include breakpoint-above('small') {
      grid-template-columns: 1fr 1fr;
    }

    @include breakpoint-above('large') {
      grid-template-columns: 1fr 1fr 1fr;
    }
  }

  &-topic-chip {
    width: 100%;
    margin-bottom: 1em;
  }

  &-description {
    margin-bottom: 0;
  }
}
</style>
