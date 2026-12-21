<script lang="ts" setup>
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useNthsStore } from '@/stores/nths'
import LargeButton from '@/components/LargeButton.vue'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import { computed, onMounted } from 'vue'
import { upcomingApplicationDeadline } from '@/services/NTHSApplicationService'
import sealUrl from '@/assets/nths/nths-logo.svg?url'
import collegeIcon from '@/assets/nths/benefit-college.svg?url'
import lettersIcon from '@/assets/nths/benefit-letters.svg?url'
import hoursIcon from '@/assets/nths/benefit-hours.svg?url'
import recognitionIcon from '@/assets/nths/benefit-recognition.svg?url'

const benefits = [
  {
    icon: collegeIcon,
    title: 'Stand out on college apps',
    body: 'Founding a chapter of a national movement is impressive',
  },
  {
    icon: lettersIcon,
    title: 'Rec letters',
    body: 'Earn letters from UPchieve staff who know your work',
  },
  {
    icon: hoursIcon,
    title: 'Volunteer hours',
    body: 'Tutoring and running your chapter both count as service hours',
  },
  {
    icon: recognitionIcon,
    title: 'National recognition',
    body: 'Signed, nationally recognized certificates for members',
  },
]

const steps = [
  {
    title: 'Apply',
    time: '10 minutes',
    body: 'Tell us why you want to lead',
  },
  {
    title: 'Get Approved',
    time: '1 week',
    body: "We'll email you once we've reviewed your application",
  },
  {
    title: 'Orientation',
    time: '30 minutes',
    body: "Learn what's expected and get help recruiting",
  },
  {
    title: 'Recruit',
    time: '21 days',
    body: 'Get 3 people tutoring on UPchieve, including you',
  },
  {
    title: 'Lead',
    time: '1-2 hrs a week',
    body: 'Run meetings, track hours, celebrate your team',
  },
]

const help = [
  {
    title: '1:1 Staff support',
    body: 'Write to the NTHS team with any question, at any step.',
  },
  {
    title: 'Office hours',
    body: 'Live video Q&A and webinars with staff and other presidents.',
  },
  {
    title: 'Guides & Templates',
    body: 'Step-by-step help for recruiting and running meetings.',
  },
  {
    title: 'President community',
    body: 'Trade ideas and celebrate wins with other chapter presidents.',
  },
]

const faqs = [
  {
    question: 'What makes my chapter official?',
    answer:
      'Get 3 active members who each finish at least 1 tutoring session. Reach 40 hours to be in good standing.',
  },
  {
    question: 'Do I need my school’s approval?',
    answer:
      'No. Many chapters run fully online with no school involvement. You can ask your school to approve it later if you want.',
  },
  {
    question: "What happens if I can't recruit enough members?",
    answer:
      'No worries! You can ask to close your chapter and continue earning volunteer hours by tutoring on UPchieve.',
  },
]

const deadline = computed(() =>
  upcomingApplicationDeadline(useFeatureFlagsStore().nthsApplicationsCloseAt)
)

const learnMoreUrl = 'https://upchieve.org/nths-1'

function onClickedLearnMore() {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_CLICKED_LEARN_MORE)
}
function onClickedApplyNow() {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_CLICKED_APPLY)
}

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_VIEWED_APPLY_NOW_PAGE)
  useNthsStore().markApplicationPageSeen()
})
</script>

<template>
  <div class="page">
    <header class="hero">
      <div class="hero-text">
        <p class="eyebrow">Founding President Application</p>
        <h1 class="hero-title">
          Start an NTHS chapter in your school or community
        </h1>
        <p class="body">
          The National Tutoring Honor Society is a student-led honor society.
          Launched in 2025 there are 100s of chapters across the country!
        </p>
        <p class="body">
          Founding Presidents build a chapter of peer tutors, earn national
          recognition, all while providing students across the country free
          help.
        </p>
        <p class="body" data-testid="nths-high-school-only">
          If you're <strong>in high school</strong> with a 3.0+ GPA you can
          apply to lead.
        </p>
        <p v-if="deadline" class="body" data-testid="nths-application-deadline">
          Deadline to apply to start a chapter is {{ deadline.closesOn }}
        </p>
        <div class="actions">
          <LargeButton
            variant="primary-blue"
            routeTo="/groups/apply/form"
            @click="onClickedApplyNow"
            >Apply to start a chapter</LargeButton
          >
          <a
            class="learn-more-link"
            :href="learnMoreUrl"
            target="_blank"
            rel="noopener noreferrer"
            @click="onClickedLearnMore"
            >Learn more</a
          >
        </div>
      </div>
      <img class="seal" :src="sealUrl" alt="" />
    </header>

    <div class="two-up">
      <section class="card">
        <h2 class="card-heading">Why start a chapter?</h2>
        <ul class="list">
          <li v-for="benefit in benefits" :key="benefit.title" class="benefit">
            <img class="benefit-icon" :src="benefit.icon" alt="" />
            <div>
              <h3 class="item-title">{{ benefit.title }}</h3>
              <p class="item-body">{{ benefit.body }}</p>
            </div>
          </li>
        </ul>
      </section>
      <section class="card">
        <h2 class="card-heading">What it takes?</h2>
        <ul class="list">
          <li v-for="step in steps" :key="step.title" class="step">
            <div class="step-head">
              <h3 class="item-title">{{ step.title }}</h3>
              <span class="step-time">{{ step.time }}</span>
            </div>
            <p class="item-body">{{ step.body }}</p>
          </li>
        </ul>
      </section>
    </div>

    <h2 class="section-heading">Help at every step</h2>
    <ul class="help-cards">
      <li v-for="card in help" :key="card.title" class="help-card">
        <h3 class="help-title">{{ card.title }}</h3>
        <p class="item-body">{{ card.body }}</p>
      </li>
    </ul>

    <section class="card">
      <h2 class="card-heading">Common questions</h2>
      <details
        v-for="(faq, index) in faqs"
        :key="faq.question"
        class="faq"
        :open="index === 0"
      >
        <summary class="faq-question">{{ faq.question }}</summary>
        <p class="item-body">{{ faq.answer }}</p>
      </details>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 32px 16px;
  text-align: left;
}
.hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 32px;
  @include breakpoint-below('medium') {
    flex-direction: column-reverse;
    align-items: center;
  }
}
.hero-text {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 560px;
}
.eyebrow {
  @include nths-quiet-eyebrow;
}
.hero-title {
  font-size: 32px;
  font-weight: 500;
  line-height: 1.25;
  margin: 0;
  @include breakpoint-below('medium') {
    font-size: 24px;
  }
}
.body {
  @include nths-body-text;
  margin: 0;
}
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 24px;
  margin-top: 8px;
}
.learn-more-link {
  color: $c-success-green;
  font-weight: 500;
  text-decoration: underline;
}
.seal {
  width: 229px;
  height: 229px;
  flex-shrink: 0;
  @include breakpoint-below('medium') {
    width: 140px;
    height: 140px;
  }
}
.two-up {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  @include breakpoint-below('medium') {
    grid-template-columns: 1fr;
  }
}
.card {
  @include nths-section-card;
}
.card-heading,
.section-heading {
  font-size: 20px;
  font-weight: 500;
  line-height: 1.3;
  margin: 0;
}
.list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
}
.benefit,
.step {
  padding: 14px 0;
  &:not(:last-child) {
    border-bottom: 1px solid $c-border-grey;
  }
}
.benefit {
  display: flex;
  gap: 16px;
}
.benefit-icon {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
}
.item-title {
  font-size: 16px;
  font-weight: 500;
  margin: 0;
}
.item-body {
  @include nths-page-subtitle;
}
.step-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
.step-time {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.help-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  list-style: none;
  margin: 0;
  padding: 0;
  @include breakpoint-below('medium') {
    grid-template-columns: 1fr 1fr;
  }
}
.help-card {
  @include nths-card(16px 18px);
}
.help-title {
  font-size: 14px;
  font-weight: 500;
  margin: 0;
}
.faq {
  padding: 16px 0;
  &:not(:last-child) {
    border-bottom: 1px solid $c-border-grey;
  }
}
.faq-question {
  cursor: pointer;
  font-size: 16px;
}
</style>
