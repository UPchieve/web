<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { onClickOutside, onKeyStroke } from '@vueuse/core'
import ChevronDownIcon from '@/assets/chevron-down.svg'
import CoachInfoPopover from '@/components/CoachInfoPopover.vue'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import type { VolunteerPublicProfileStatsPublic } from '@upchieve/api-contracts/sessions'
import type { VolunteerStatus } from '@/types/users'
import { getSharedStats } from '@/utils/volunteer-shared-stats'

const props = defineProps<{
  name: string
  info: VolunteerPublicProfileStatsPublic
  status?: VolunteerStatus
  isFavorite?: boolean
  sessionId?: string
  volunteerId?: string
}>()

const isOpen = ref(false)
const hasOpened = ref(false)
const root = ref<HTMLElement>()

const fieldsShown = computed(() => [
  ...(props.info.occupation?.length ? ['occupation'] : []),
  ...getSharedStats(props.info).map((stat) => stat.key),
])

function toggle() {
  isOpen.value = !isOpen.value
  if (isOpen.value && !hasOpened.value) {
    hasOpened.value = true
    AnalyticsService.captureEvent(
      EVENTS.STUDENT_CLICKED_LEARN_MORE_ABOUT_COACH,
      { sessionId: props.sessionId, volunteerId: props.volunteerId }
    )
  }
}

onClickOutside(root, () => {
  isOpen.value = false
})
onKeyStroke('Escape', () => {
  isOpen.value = false
})

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.STUDENT_SAW_LEARN_MORE_ABOUT_COACH, {
    sessionId: props.sessionId,
    volunteerId: props.volunteerId,
    fieldsShown: fieldsShown.value,
  })
})
</script>

<template>
  <div ref="root" class="coach-info-dropdown">
    <button
      type="button"
      class="coach-info-dropdown__toggle"
      :class="{ 'coach-info-dropdown__toggle--open': isOpen }"
      :aria-expanded="isOpen"
      :aria-label="
        isOpen ? `Hide info about ${name}` : `Show info about ${name}`
      "
      data-testid="coach-info-toggle"
      @click="toggle"
    >
      <ChevronDownIcon
        class="coach-info-dropdown__chevron"
        aria-hidden="true"
      />
    </button>
    <CoachInfoPopover
      v-if="isOpen"
      class="coach-info-dropdown__panel"
      :name="name"
      :info="info"
      :status="status"
      :isFavorite="isFavorite"
    />
  </div>
</template>

<style lang="scss" scoped>
.coach-info-dropdown {
  display: flex;
  align-items: center;

  &__toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2px;
    border: none;
    border-radius: 4px;
    background: none;
    color: #fff;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid #fff;
    }
  }

  &__chevron {
    width: 22px;
    height: 22px;
    transition: transform 0.15s ease;
  }

  &__toggle--open &__chevron {
    transform: rotate(180deg);
  }

  &__panel {
    position: absolute;
    top: calc(100% + 16px);
    left: 24px;
    right: 24px;
    z-index: 10;
    width: auto;
    max-width: none;
  }
}
</style>
