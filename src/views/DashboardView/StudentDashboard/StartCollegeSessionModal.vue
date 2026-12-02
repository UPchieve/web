<template>
  <div class="start-college-session-modal uc-column items-center">
    <updog-college />
    <h1>Want help getting into college?</h1>
    <large-button
      primary
      class="button"
      :showArrow="false"
      @click="startSession"
    >
      Chat with a coach!
    </large-button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { EVENTS, POSTHOG_FEATURE_FLAGS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import LargeButton from '@/components/LargeButton.vue'
import UpdogCollege from '@/assets/updog-college.svg'

const props = defineProps<{
  modalData: { sessionTopic: string }
}>()

const router = useRouter()

const analyticsProperties = computed(() => ({
  topic: props.modalData.sessionTopic,
  subject: 'college',
  featureFlag: POSTHOG_FEATURE_FLAGS.AUTO_START_COLLEGE_SESSION,
}))

AnalyticsService.captureEvent(
  EVENTS.STUDENT_SHOWED_START_COLLEGE_SESSION,
  analyticsProperties.value
)

function startSession() {
  AnalyticsService.captureEvent(
    EVENTS.STUDENT_CLICKED_START_COLLEGE_SESSION,
    analyticsProperties.value
  )
  router.push(`/session/college/${props.modalData.sessionTopic}/`)
}
</script>

<style lang="scss" scoped>
h1 {
  @include font-category('display-small');
  margin: 24px 0;
}

.button {
  margin-bottom: 30px;
  color: white;
  background-color: $c-information-blue;

  &:hover {
    background: darken($c-information-blue, 5%);
  }
}
</style>
