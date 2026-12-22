<template>
  <div class="SubjectSelection">
    <h2 v-if="showDashboardRedesign">
      Choose from all of our available subjects!
    </h2>
    <loader v-if="isFetchingSubjects" class="uc-column items-center" />
    <p v-else-if="fetchingSubjectsError" class="error">
      We had trouble loading the list of subjects. Please try refreshing the
      page.
    </p>
    <div v-else>
      <!-- Re-mount when flags change after login, for the coach experiment -->
      <recent-subjects
        :key="String(isDashboardCoachesEligible)"
        :disabled="isCardDisabled"
      />
      <div :class="showDashboardRedesign ? 'cards' : 'cards-old'">
        <subject-card
          v-for="(card, index) in cards"
          v-bind:key="index"
          :title="card.title"
          :subtitle="card.subtitle"
          :svg="card.svg"
          :topic="card.topic"
          :subtopics="card.subtopics"
          :subtopicDisplayNames="card.subtopicDisplayNames"
          :button-text="card.buttonText"
          :routeTo="card.routeTo"
          :isDisabled="isCardDisabled"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import { storeToRefs } from 'pinia'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import { useSubjectsStore } from '@/stores/subjects'
import SubjectCard from './SubjectCard.vue'
import ReferralSVG from '@/assets/dashboard_icons/student/referral.svg'
import LightBulbSVG from '@/assets/dashboard_icons/student/light-bulb.svg'
import Loader from '@/components/Loader.vue'
import RecentSubjects from './RecentSubjects.vue'
import { useIsDashboardCoachesEligible } from '@/composables/useDashboardCoaches'

const { hasCooldown, isSessionAlive } = storeToRefs(useSessionStore())
const {
  isFetchingSubjects,
  fetchingSubjectsError,
  sessionRequestTopicCards: topicCards,
} = storeToRefs(useSubjectsStore())
const { user, showDashboardRedesign } = storeToRefs(useUserStore())
const isDashboardCoachesEligible = useIsDashboardCoachesEligible()

type TopicCard = (typeof topicCards.value)[number]
type Card = Partial<Omit<TopicCard, 'svg'>> & {
  title: string
  svg?: string | Component
  subtitle?: string
  buttonText?: string
  routeTo?: string
}

const cards = computed(() => {
  const cards: Card[] = [...topicCards.value]
  if (!showDashboardRedesign.value) {
    cards.push({
      title: 'Give Feedback',
      subtitle:
        'Help us improve by telling us what new subjects and features you want!',
      svg: LightBulbSVG,
      buttonText: 'Give feedback',
      routeTo: '/contact',
    })

    cards.push({
      title: 'Invite Your Friends',
      subtitle: 'Share UPchieve with a friend!',
      svg: ReferralSVG,
      buttonText: 'Learn More',
    })
  }
  return cards
})

const isCardDisabled = computed(
  () =>
    hasCooldown.value ||
    isSessionAlive.value ||
    user.value.banType === 'complete'
)
</script>

<style lang="scss" scoped>
.SubjectSelection {
  margin-top: 30px;
}

h2 {
  @include font-category('heading');
  margin: 0;
  padding: 0;
  text-align: left;
}

.cards-old {
  @include flex-container(column);
  @include child-spacing(top, 16px);
  margin-top: 10px;

  @include breakpoint-above('medium') {
    @include child-spacing(top, 0);
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
    gap: 40px;
  }
}

.cards {
  column-gap: 16px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 20px;
  row-gap: 16px;

  @include breakpoint-below('huge') {
    grid-template-columns: repeat(2, 1fr);
  }

  @include breakpoint-below('small') {
    grid-template-columns: repeat(1, 1fr);
  }
}

.waiting-period {
  @include font-category('body');
  color: white;
  margin-bottom: 40px;
  background: $c-warning-orange;
  padding: 1em;
  border-radius: 8px;
  text-align: center;

  @include breakpoint-above('medium') {
    margin-bottom: initial;
  }

  // @note - temporary fix for if the mobile waiting period
  //         message happens to render on a large screen
  @include breakpoint-above('large') {
    @include flex-container(row, center, center);
    @include font-category('heading');
    margin-top: initial;
  }
}

.loader--center {
  margin-right: auto;
  margin-left: auto;
  width: 100%;
}

.error {
  color: $c-error-red;
}
</style>
