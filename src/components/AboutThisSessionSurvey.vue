<template>
  <div class="about-this-session-survey">
    <div
      :class="{
        'alert alert-info': !complete,
        'alert alert-success': complete,
      }"
    >
      <span v-if="complete" data-testid="completed-message"
        >Thank you for your feedback!</span
      >
      <span v-else data-testid="feedback-prompt"
        >Please help us improve this page by answering a few questions:</span
      >
    </div>
    <div v-if="!complete">
      <div class="question-1" data-testid="question-1">
        <span class="question-text">Is this information helpful?</span>
        <div class="question-1">
          <div class="question-1--options">
            <ThumbsUpDownButtons
              :onClickThumbsUp="() => submitRating(1)"
              :onClickThumbsDown="() => submitRating(-1)"
            />
          </div>
        </div>
      </div>
      <div
        class="question-2"
        v-if="question1Complete"
        ref="question2"
        data-testid="question-2"
      >
        <span class="question-text"
          >What made you choose {{ ratingEmoji }}?</span
        >
        <textarea
          autocomplete="off"
          class="comments-textarea"
          v-model="comments"
          ref="commentsTextArea"
          data-testid="comments-textarea"
        />
        <large-button
          primary
          @click="submitComments"
          data-testid="submit-feedback-btn"
          >Submit</large-button
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AnalyticsService from '@/services/AnalyticsService'
import LargeButton from '@/components/LargeButton.vue'
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { EVENTS } from '@/consts'
import ThumbsUpDownButtons from '@/components/ThumbsUpDownButtons.vue'

const question2Ref = useTemplateRef<HTMLElement>('question2')
const commentsTextAreaRef =
  useTemplateRef<HTMLTextAreaElement>('commentsTextArea')

const comments = ref<string | null>(null)
const complete = ref(false)
const question1Complete = ref(false)
const rating = ref(0)

const route = useRoute()
const sessionId = computed(() => route.params.sessionId)
const generalEventProperties = computed(() => ({
  sessionId: sessionId.value,
}))
const ratingEmoji = computed(() =>
  rating.value === 0 ? 'that response' : rating.value === 1 ? '👍' : '👎'
)

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.USER_SHOWN_ABOUT_THIS_SESSION_SURVEY, {
    ...generalEventProperties.value,
  })
})

async function submitRating(val: number) {
  rating.value = val
  AnalyticsService.captureEvent(EVENTS.SELECTED_ABOUT_THIS_SESSION_RATING, {
    ...generalEventProperties.value,
    rating: val,
  })
  question1Complete.value = true
  await nextTick()
  question2Ref.value?.scrollIntoView({ behavior: 'smooth' })
  commentsTextAreaRef.value?.focus()
}

function submitComments() {
  AnalyticsService.captureEvent(EVENTS.SUBMITTED_ABOUT_THIS_SESSION_COMMENTS, {
    ...generalEventProperties.value,
    comments: comments.value,
  })
  complete.value = true
}
</script>

<style lang="scss" scoped>
.about-this-session-survey {
  display: flex;
  flex-direction: column;
  padding: 5% 5% 5% 5%;
}

.question-1 {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;

  &--options {
    display: flex;
    flex-direction: row;
    gap: 25px;
  }
}
.question-2 {
  padding-top: 16px;
  display: flex;
  flex-direction: column;
  width: 100%;
  align-items: center;
  gap: 8px;
}

.comments-textarea {
  width: 100%;
  height: 120px;
  border: 1px solid $c-border-grey;
  border-radius: 5px;
  padding: 1em;
  resize: none;
  &:focus {
    outline: none;
    border-color: $c-success-green;
  }
}
</style>
