<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { EVENTS } from '@/consts'
import AnalyticsService from '@/services/AnalyticsService'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import type { AvailabilitySharingPreference } from '@/types/availability'

const props = defineProps<{ hasUnsavedHours: boolean }>()
const preference = ref<AvailabilitySharingPreference>()
const isSaving = ref(false)
const error = ref('')

async function save(sharing: boolean) {
  if (!preference.value || isSaving.value || (sharing && props.hasUnsavedHours))
    return

  isSaving.value = true
  error.value = ''
  try {
    await NetworkService.saveCoachAvailabilitySharingPreference(
      sharing ? 'share' : 'keep_private'
    )
    preference.value = { ...preference.value, sharing }
    AnalyticsService.captureEvent(EVENTS.COACH_AVAILABILITY_SHARING_CHANGED, {
      sharing,
    })
  } catch (err) {
    LoggerService.noticeError(err)
    error.value = 'Could not save your sharing preference. Please try again.'
  } finally {
    isSaving.value = false
  }
}

onMounted(async () => {
  try {
    preference.value =
      await NetworkService.getCoachAvailabilitySharingPreference()
  } catch (err) {
    LoggerService.noticeError(err)
  }
})
</script>

<template>
  <section
    v-if="preference && (preference.canOptIn || preference.sharing)"
    class="availability-sharing"
  >
    <div class="availability-sharing__copy">
      <h2>Availability sharing</h2>
      <p>
        {{
          preference.sharing
            ? `Students you've coached before can see your hours.`
            : `Let students you've coached before see your hours.`
        }}
      </p>
      <p v-if="!preference.sharing && hasUnsavedHours">
        Save your hours before sharing.
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <button
      type="button"
      class="uc-form-button availability-sharing__button"
      data-testid="coach-availability-sharing-button"
      :disabled="isSaving || (!preference.sharing && hasUnsavedHours)"
      @click="save(!preference.sharing)"
    >
      {{
        preference.sharing ? 'Stop sharing availability' : 'Share availability'
      }}
    </button>
  </section>
</template>

<style scoped lang="scss">
.availability-sharing {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin: 12px 0 16px;
  padding: 12px 16px;
  border-radius: 12px;
  background: $c-background-blue;

  h2 {
    @include font-category('subheading');
    margin: 0 0 4px;
  }

  p {
    margin: 0;
  }

  p + p {
    margin-top: 4px;
  }

  &__copy {
    flex: 1 1 240px;
    min-width: 0;
  }

  &__button {
    flex: 0 0 auto;
    width: auto;
    max-width: 100%;
    height: auto;
    min-height: 40px;
    margin: 0 0 0 auto;
    padding: 8px 16px;
  }
}
</style>
