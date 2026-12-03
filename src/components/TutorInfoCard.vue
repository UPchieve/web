<script lang="ts" setup>
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import CoachInfoPopover from '@/components/CoachInfoPopover.vue'
import type { VolunteerPublicProfileStatsPublic } from '@upchieve/api-contracts/sessions'
import { hasSharedInfo } from '@/utils/volunteer-shared-stats'

// Preview, for the volunteer, of the coach card students see in a session
const props = defineProps<{
  info: VolunteerPublicProfileStatsPublic
  showOnlineStatus?: boolean
}>()

const { user } = storeToRefs(useUserStore())
const name = computed(() => user.value.firstname ?? '')

const hasAnyInfo = computed(() => hasSharedInfo(props.info))
</script>

<template>
  <CoachInfoPopover
    v-if="hasAnyInfo"
    class="tutor-info-card"
    data-testid="tutor-info-card"
    :name="name"
    :info="info"
    :status="showOnlineStatus ? 'online' : undefined"
  />
</template>

<style scoped lang="scss">
// Fill the preview area instead of the popover's fixed width
.tutor-info-card {
  width: 100%;
  max-width: none;
  box-sizing: border-box;
}
</style>
