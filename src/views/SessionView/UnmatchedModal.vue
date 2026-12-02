<template>
  <modal :closeModal="() => false" :backText="''">
    <div class="unmatched-modal">
      <header>
        <h1 class="unmatched-modal__title">
          Sorry! We couldn’t match your request this time.
        </h1>
      </header>

      <h2 class="unmatched-modal__subtitle">
        Please try again between 12 pm -12 am ET. More coaches will be around to
        help you then 😊
      </h2>

      <separator />

      <footer class="unmatched-modal__footer">
        <div class="unmatched-modal__buttons">
          <large-button primary @click="end">Back to dashboard</large-button>
        </div>
      </footer>
    </div>
  </modal>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useAppStore } from '@/stores/app'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import SessionService from '@/services/SessionService'
import { EVENTS } from '@/consts'
import Modal from '@/components/Modal.vue'
import Separator from '@/components/Separator.vue'
import LargeButton from '@/components/LargeButton.vue'

const props = defineProps<{
  sessionId: string
}>()

const { mobileMode } = storeToRefs(useAppStore())

onMounted(() => {
  // Session toggle buttons are rendered on a higher stacking context
  // than this modal in mobile. Hide the buttons when mounted
  if (mobileMode.value) {
    const sessionToggleButtons = Array.from(
      document.querySelectorAll<HTMLElement>('.toggleButton')
    )
    for (const element of sessionToggleButtons) {
      element.style.position = 'static'
    }
  }
})

async function end() {
  const data = {
    timeout: 45,
  }
  await NetworkService.timedOutSession(props.sessionId, data)
  AnalyticsService.captureEvent(EVENTS.SESSION_TIMED_OUT_45_MINS, {
    event: EVENTS.SESSION_TIMED_OUT_45_MINS,
  })
  await SessionService.endAndExitSession()
}
</script>

<style lang="scss" scoped>
.unmatched-modal {
  @include flex-container(column);

  &__title {
    @include font-category('display-small');
  }

  &__subtitle {
    @include font-category('body');
    margin: 0 0 35px;
    color: $c-secondary-grey;
    font-size: 15px;
  }

  &__buttons {
    margin-top: 16px;
    @include flex-container(row, flex-end);
    @include child-spacing(left, 16px);
  }
}
</style>
