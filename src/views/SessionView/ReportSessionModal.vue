<template>
  <div class="report-modal">
    <h1 class="report-modal__title">Report this session</h1>
    <h2 class="report-modal__subtitle">
      {{ reportModalSubtitle }}
      <a :href="guidelineLink" target="_blank" rel="noopener noreferrer">
        Review guidelines here.
      </a>
    </h2>

    <div class="report-modal__section">
      <div class="report-modal__label">Reason for reporting</div>
      <FormSelect
        name="reportReason"
        v-model="reportReason"
        :options="reportReasonOptionsToDisplay"
      />
    </div>
    <div class="report-modal__section">
      <div class="report-modal__label">Tell us what happened</div>
      <textarea
        autocomplete="off"
        class="report-modal__message"
        v-model="reportMessage"
        placeholder="(Optional) Write a 1-2 sentence summary of what happened"
        rows="3"
      />
    </div>
    <div class="report-modal__footer">
      <div v-if="error" class="report-modal__error">{{ error }}</div>
      <div class="report-modal__buttons">
        <large-button @click="cancel">Cancel</large-button>
        <large-button
          primary
          @click="submit"
          :disabled="!isFormComplete ? true : null"
          >Report</large-button
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import NetworkService from '@/services/NetworkService'
import AnalyticsService from '@/services/AnalyticsService'
import LargeButton from '@/components/LargeButton.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import {
  EVENTS,
  volunteerReportReasonOptions,
  studentReportReasonOptions,
} from '@/consts'
import type { Uuid } from '@/types/shared'

const studentGuidelineLink =
  'https://help.upchieve.org/en/articles/24-coach-community-guidelines'
const volunteerGuidelineLink =
  'https://upc-training-materials.s3.us-east-2.amazonaws.com/reporting-guidelines.pdf'
const studentSubtitleText =
  'Only report a tutor for serious safety or community guideline violations. For other concerns (tutor was unhelpful, ran out of time, technical issues), please use the feedback form after the session.'
const volunteerSubtitleText =
  'Reporting students will result in immediate action from UPchieve. If you have a concern that requires less immediate attention, please let us know in the feedback form after your session is complete. Not sure what to do?'

type ReportReason =
  | (typeof volunteerReportReasonOptions)[number]
  | (typeof studentReportReasonOptions)[number]

const props = defineProps<{
  modalData: {
    currentSession: { id: Uuid }
    source?: 'session' | 'recap'
    toggleReportSubmitted?: () => void
  }
}>()

const { isVolunteer, isStudent } = storeToRefs(useUserStore())
const { hide: hideAppModal } = useAppModalStore()

const reportReason = ref<ReportReason | null>(null)
const reportMessage = ref('')
const error = ref('')

const isFormComplete = computed(() => !!reportReason.value)
const currentSession = computed(() => props.modalData.currentSession)
const isInRecap = computed(() => props.modalData.source === 'recap')
const reportReasonOptionsToDisplay = computed(() =>
  isVolunteer.value
    ? [...volunteerReportReasonOptions]
    : [...studentReportReasonOptions]
)
const guidelineLink = computed(() =>
  isStudent.value ? studentGuidelineLink : volunteerGuidelineLink
)
const reportModalSubtitle = computed(() =>
  isStudent.value ? studentSubtitleText : volunteerSubtitleText
)

onMounted(() => {
  if (isInRecap.value)
    AnalyticsService.captureEvent(EVENTS.SESSION_RECAP_DM_REPORT_MODAL_SHOWN, {
      sessionId: currentSession.value.id,
    })
})

async function submit() {
  const reason = reportReason.value
  if (!reason) return
  error.value = ''
  try {
    await NetworkService.reportSession({
      sessionId: currentSession.value.id,
      reportReason: reason,
      reportMessage: reportMessage.value,
      source: props.modalData.source,
    })
    props.modalData.toggleReportSubmitted?.()
  } catch {
    error.value = 'Failed to submit report. Please try again.'
    return
  }

  if (isInRecap.value)
    AnalyticsService.captureEvent(
      EVENTS.SESSION_RECAP_DM_REPORT_MODAL_SUBMITTED,
      {
        sessionId: currentSession.value.id,
      }
    )

  hideAppModal()
}

function cancel() {
  hideAppModal()
}
</script>

<style lang="scss" scoped>
.report-modal {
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

  &__section {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: stretch;

    &:not(:last-of-type) {
      margin-bottom: 20px;
    }
  }

  &__label {
    align-self: flex-start;
    font-size: 16px;
    font-weight: 500;
    margin-bottom: 5px;
  }

  &__message {
    padding: 10px;
    border: solid 1px $c-border-grey;
    border-radius: 5px;
    resize: none;

    &:focus {
      outline: none;
    }
  }

  &__error {
    color: $c-error-red;
    font-size: 14px;
    margin-bottom: 8px;
  }

  &__buttons {
    margin-top: 16px;
    @include flex-container(row, flex-end);
    @include child-spacing(left, 16px);
  }
}
</style>
