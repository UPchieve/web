<template>
  <button
    class="coach-card"
    data-testid="recent-coach-button"
    type="button"
    aria-haspopup="dialog"
    :aria-label="`Request ${coach.firstName}. Online now. Last helped you with ${coach.lastSubject}.`"
    :disabled="disabled"
    @click="requestCoach"
  >
    <CoachAvatar status="online" :size="40" />
    <span class="coach-card-text">
      <span>Request {{ coach.firstName }}</span>
      <span class="coach-card-subtitle">Last: {{ coach.lastSubject }}</span>
    </span>
    <arrow-icon class="arrow-icon" />
  </button>
</template>

<script setup lang="ts">
import ArrowIcon from '@/assets/arrow.svg'
import CoachAvatar from '@/components/CoachAvatar.vue'
import { useAppModalStore } from '@/stores/app/modal'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import type { DashboardCoach } from '@/composables/useDashboardCoaches'

const props = withDefaults(
  defineProps<{
    coach: DashboardCoach
    position: number
    disabled?: boolean
  }>(),
  { disabled: false }
)

const modal = useAppModalStore()

function requestCoach() {
  const { volunteerId, firstName, lastSubject, subjects } = props.coach
  AnalyticsService.captureEvent(EVENTS.STUDENT_DASHBOARD_REREQUEST_CLICKED, {
    volunteerId,
    position: props.position,
    lastSubject,
  })

  modal.show({
    component: 'SubjectSelectionModal',
    data: {
      backText: 'Dashboard',
      showTemplateButtons: false,
      volunteerSubjects: subjects,
      volunteerName: firstName,
      sessionArgs: { requestedVolunteerId: volunteerId },
      onSubjectSelected: (name: string) => {
        const subject = subjects.find((option) => option.name === name)
        if (!subject) return
        AnalyticsService.captureEvent(
          EVENTS.STUDENT_CLICKED_REQUEST_TUTOR_AGAIN,
          {
            sourceView: 'student-dashboard',
            requestedVolunteerId: volunteerId,
            subject: subject.name,
            topic: subject.topicName,
          }
        )
      },
    },
  })
}
</script>

<style lang="scss" scoped>
.coach-card {
  @include flex-container(row, space-between, center);
  background-color: $upchieve-white;
  border: 1px solid $border-grey;
  border-radius: 8px;
  cursor: pointer;
  padding: 1em 1.4em;
  text-align: left;

  &:hover:enabled {
    background-color: $selected-green;
    border: 1px solid $c-success-green;

    & .arrow-icon {
      visibility: initial;
      fill: $c-success-green;
    }
  }

  &:disabled {
    opacity: 75%;
    cursor: default;
  }

  &-text {
    @include flex-container(column);
    flex: 1;
    min-width: 0;
    margin-left: 1em;
    line-height: 20px;
    font-size: 14px;

    > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &-subtitle {
    font-size: 12px;
    line-height: 18px;
    color: $c-secondary-grey;
  }
}

.arrow-icon {
  visibility: hidden;
  margin-left: 0.8em;
  width: 20px;
  height: 20px;
}
</style>
