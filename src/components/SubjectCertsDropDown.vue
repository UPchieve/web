<template>
  <div class="training">
    <template v-if="!isLargeDevice">
      <h3 class="training__header" v-for="header in headers" :key="header">
        {{ header }}
      </h3>
    </template>

    <template
      v-for="cert in certData"
      :key="`subject-certs-${cert.displayName}`"
    >
      <div class="training__cert">
        <check-mark
          :checked="isComplete(cert.key) || hasUnlockedSubject(cert.key)"
        />
        <div class="training__cert-title">
          <span>{{ cert.displayName }}</span>
          <span
            :data-testid="`cert-${cert.key}`"
            class="training__status"
            :class="{
              'training__status--completed': isComplete(cert.key),
              'training__status--unlocked': hasUnlockedSubject(cert.key),
            }"
            >{{ progressStatus(cert.key) }}</span
          >
        </div>
      </div>

      <div class="training__subjects-unlocked">
        <span v-if="isLargeDevice" class="training__subjects-unlocked--mobile"
          >Subjects Unlocked:</span
        >
        <span
          v-for="subject in cert.subjectsIncluded"
          :key="subject.displayName"
          class="training__subjects-unlocked--subject"
          >{{ subject.displayName }}</span
        >
      </div>

      <div class="action-btns">
        <router-link
          :to="certReviewLink(cert.key)"
          class="action-btns__review-link"
        >
          <span class="action-btns__review-link--text">Review</span>
          <arrow-icon class="action-btns__review-link--arrow-icon" />
        </router-link>

        <div class="actions">
          <large-button
            primary
            :showArrow="false"
            :routeTo="
              !isComplete(cert.key) || hasUnlockedSubject(cert.key)
                ? certQuizLink(cert.key)
                : null
            "
            class="action-btns__quiz-btn"
            :disabled="isComplete(cert.key)"
            :data-testid="`start-quiz-btn-${cert.key}`"
          >
            <span>{{ actionButtonText(cert.key) }}</span>
          </large-button>
          <div
            v-if="isComplete(cert.key) || hasUnlockedSubject(cert.key)"
            class="date-passed"
          >
            <span>{{ certUnlockedDate(cert.key) }}</span>
          </div>
        </div>
      </div>

      <div class="training__row-border" />
    </template>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import { mapState as mapPiniaState } from 'pinia'
import { useAppStore } from '@/stores/app'
import Case from 'case'
import { quizRoute } from '@/utils/quiz-route'
import CheckMark from '@/components/CheckMark.vue'
import LargeButton from '@/components/LargeButton.vue'
import ArrowIcon from '@/assets/arrow.svg'
import { dayjs } from '@/utils/time-utils'

export default {
  name: 'SubjectCertsDropDown',
  components: {
    CheckMark,
    LargeButton,
    ArrowIcon,
  },
  props: {
    headers: {
      type: Array,
      required: true,
    },
    certData: {
      type: Array,
      required: true,
    },
    trainingCourse: {
      type: Boolean,
    },
  },

  computed: {
    ...mapPiniaState(useAppStore, ['windowWidth']),
    ...mapState({
      user: (state) => state.user.user,
    }),
    isLargeDevice() {
      const largeScreenBreakpoint = 992

      return this.windowWidth <= largeScreenBreakpoint
    },
  },

  methods: {
    isComplete(cert) {
      return this.user.certifications[cert].passed
    },
    hasUnlockedSubject(cert) {
      if (this.isComplete(cert)) return false
      return this.user.subjects.includes(cert)
    },
    certReviewLink(cert) {
      return `/training/review/${Case.kebab(cert)}`
    },
    certQuizLink(cert) {
      return quizRoute(cert)
    },
    progressStatus(cert) {
      if (this.isComplete(cert)) return 'Completed'
      if (this.hasUnlockedSubject(cert)) return 'Unlocked'
      else return 'Not started'
    },
    actionButtonText(cert) {
      if (this.isComplete(cert)) return 'Completed'
      else return 'Start quiz'
    },
    certUnlockedDate(cert) {
      const dateUnlocked = this.user.certifications[cert].lastAttemptedAt
      if (!dateUnlocked) return ''
      return `Unlocked on ${dayjs(dateUnlocked).format('MM/DD/YYYY')}`
    },
  },
}
</script>

<style lang="scss" scoped>
a {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.actions {
  @include flex-container(column, center, center);
}

.date-passed {
  font-size: 12px;
  margin-top: 6px;
}
</style>
