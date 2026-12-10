<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { whenever } from '@vueuse/core'
import { EVENTS } from '@/consts'
import Modal from '@/components/Modal.vue'
import LargeButton from '@/components/LargeButton.vue'
import CrossIcon from '@/assets/cross.svg'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import type {
  AvailabilitySharingDecision,
  AvailabilitySharingPreference,
} from '@/types/availability'

const props = defineProps<{ blocked?: boolean }>()
const preference = ref<AvailabilitySharingPreference>()
const visible = computed(
  () =>
    !props.blocked &&
    preference.value?.canOptIn &&
    !preference.value.sharing &&
    !preference.value.hasHandledSharingPrompt
)
const saving = ref(false)
const error = ref('')
onMounted(async () => {
  try {
    preference.value =
      await NetworkService.getCoachAvailabilitySharingPreference()
  } catch (err) {
    LoggerService.noticeError(err)
  }
})

whenever(
  visible,
  () =>
    AnalyticsService.captureEvent(
      EVENTS.COACH_AVAILABILITY_SHARING_PROMPT_SEEN
    ),
  { once: true }
)

async function decide(decision: AvailabilitySharingDecision) {
  if (!preference.value || saving.value) return

  saving.value = true
  error.value = ''
  try {
    await NetworkService.saveCoachAvailabilitySharingPreference(decision)
    preference.value.hasHandledSharingPrompt = true
    AnalyticsService.captureEvent(
      EVENTS.COACH_AVAILABILITY_SHARING_PROMPT_ANSWERED,
      {
        decision,
      }
    )
  } catch (err) {
    LoggerService.noticeError(err)
    error.value = 'Could not save your choice. Please try again.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Modal
    v-if="visible"
    class="availability-sharing-overlay"
    disable-modal-mobile-mode
    :close-modal="() => decide('dismissed')"
  >
    <div
      class="availability-sharing-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="availability-sharing-title"
      @keydown.esc.stop="decide('dismissed')"
    >
      <button
        class="availability-sharing-modal__close"
        type="button"
        aria-label="Close availability prompt"
        :disabled="saving"
        @click="decide('dismissed')"
      >
        <CrossIcon aria-hidden="true" focusable="false" />
      </button>
      <h1 id="availability-sharing-title">Share your availability?</h1>
      <p>
        Show your usual hours to students you’ve coached before so they know
        when to request another session.
      </p>
      <div class="availability-sharing-modal__actions">
        <LargeButton
          variant="outlined"
          :show-arrow="false"
          :disabled="saving"
          @click="decide('keep_private')"
        >
          Keep private
        </LargeButton>
        <LargeButton
          variant="primary-blue"
          :show-arrow="false"
          :disabled="saving"
          @click="decide('share')"
        >
          Share availability
        </LargeButton>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.availability-sharing-overlay :deep(.upc-modal-form) {
  @include breakpoint-below('medium') {
    width: calc(100% - 32px);
    height: auto;
    max-height: 85vh;
    padding: 20px 20px 0;
    border-radius: 12px;
    animation: none;
  }
}

.availability-sharing-modal {
  position: relative;

  h1 {
    @include font-category('display-small');
    padding-right: 40px;
    margin: 0 0 12px;
  }

  p {
    @include font-category('body');
    color: $c-secondary-grey;
    margin: 0;
  }

  &__close {
    position: absolute;
    top: -12px;
    right: -12px;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 0;
    background: transparent;

    @include breakpoint-above('medium') {
      top: -24px;
      right: -24px;
    }

    svg {
      width: 16px;
      height: 16px;
    }
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 24px;
  }
}
</style>
