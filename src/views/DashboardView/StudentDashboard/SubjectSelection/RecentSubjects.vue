<template>
  <div v-if="isReady">
    <h2 class="recent-subjects-title">
      {{ coaches.length ? 'Jump back in' : 'Your recent subjects' }}
    </h2>
    <div class="recent-subjects-cards">
      <recent-subject-card
        v-if="!coaches.length"
        @subject-clicked="goToCollegeJourney"
        :subject="journeySubject"
        :disabled="disabled"
        class="recent-subjects-cards__card"
      />

      <recent-subject-card
        v-for="subject in recentSubjects"
        @subject-clicked="togglePresessionSurvey"
        :key="subject"
        :subject="subjects[subject]"
        :disabled="disabled"
        class="recent-subjects-cards__card"
      />

      <recent-coach-button
        v-for="(coach, index) in coaches"
        :key="coach.volunteerId"
        :coach="coach"
        :position="index + 1"
        :disabled="disabled"
        class="recent-subjects-cards__card"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
import RecentSubjectCard from './RecentSubjectCard.vue'
import RecentCoachButton from './RecentCoachButton.vue'
import { useDashboardCoaches } from '@/composables/useDashboardCoaches'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import type { SubjectWithTopicPublic } from '@/types/subjects'

withDefaults(defineProps<{ disabled?: boolean }>(), { disabled: false })

const router = useRouter()
const { subjects } = storeToRefs(useSubjectsStore())
const { user } = storeToRefs(useUserStore())
const { show: showAppModal } = useAppModalStore()
const { coaches, isReady } = useDashboardCoaches()

// Coaches take the place of the oldest recent subjects, so we show 3 in total.
// There are never more than 2 coaches (MAX_COACHES in useDashboardCoaches).
const MAX_SUBJECTS_AND_COACHES = 3
const recentSubjects = computed(() =>
  user.value.latestRequestedSubjects.slice(
    0,
    Math.max(0, MAX_SUBJECTS_AND_COACHES - coaches.value.length)
  )
)

const journeySubject = {
  displayName: 'Your Path to College',
  topicIconLink: 'https://cdn.upchieve.org/site-images/topic-icons/college.svg',
}

function togglePresessionSurvey(subject: SubjectWithTopicPublic) {
  showAppModal({
    component: 'SubjectSelectionModal',
    data: {
      topic: subject.topicName,
      title: subject.displayName,
      svg: subject.topicIconLink,
      preSelectedSubtopic: subject.name,
    },
  })
}

function goToCollegeJourney() {
  AnalyticsService.captureEvent(EVENTS.GUIDED_JOURNEY_BANNER_CLICKED)
  router.push('/journeys')
}
</script>

<style lang="scss" scoped>
.recent-subjects {
  &-title {
    font-size: 18px;
  }

  &-cards {
    @include flex-container(column);

    @include breakpoint-above('small') {
      @include flex-container(row, initial, center);
      flex-flow: wrap;
    }

    @include breakpoint-between('760px', '992px') {
      @include flex-container(column);
    }

    @include breakpoint-above('large') {
      @include flex-container(row, initial, center);
      flex-flow: wrap;
    }

    &__card {
      margin-bottom: 1em;

      @include breakpoint-above('small') {
        width: 45%;
        margin-right: 1em;
      }

      @include breakpoint-between('760px', '992px') {
        width: 70%;
      }

      @include breakpoint-above('large') {
        width: 250px;
        margin-right: 1em;
      }
    }
  }
}
</style>
