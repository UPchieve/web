<script lang="ts" setup>
import { computed, reactive } from 'vue'
import LargeButton from '@/components/LargeButton.vue'
import FormCheckBox from '@/components/FormCheckBox.vue'
import { nthsCommitments } from '@/services/NTHSApplicationService'
import { getAcademicYear } from '@/utils/academic-year'
import type { NTHSRenewalCommitments } from '@/services/NTHSGroupService'

export type AcceptPresidencyProps = {
  chapterName: string
  schoolYear?: string
  schoolYearEnd?: number
  confirmReturn?: boolean
}

const props = defineProps<AcceptPresidencyProps>()
const emit = defineEmits<{
  (e: 'accept', commitments: NTHSRenewalCommitments): void
  (e: 'cancel'): void
}>()

const commitments = computed(() =>
  nthsCommitments(props.schoolYearEnd ?? getAcademicYear().yearEnd)
)
const checked = reactive<Record<string, boolean>>(
  Object.fromEntries(commitments.value.map(({ key }) => [key, false]))
)
const canAccept = computed(() =>
  commitments.value.every(({ key }) => checked[key])
)

function onAccept() {
  if (!canAccept.value) return
  emit(
    'accept',
    Object.fromEntries(
      commitments.value.map(({ key }) => [key, true])
    ) as NTHSRenewalCommitments
  )
}

function onCancel() {
  emit('cancel')
}

defineExpose({ onCancel })
</script>

<template>
  <div class="accept-presidency">
    <p class="eyebrow">
      {{ confirmReturn ? 'Confirm your return' : 'Accept the presidency' }}
    </p>
    <h2 class="title">
      Lead your chapter<template v-if="schoolYear">
        in {{ schoolYear }}</template
      >
    </h2>
    <p class="body">
      Confirm your commitment to lead <strong>{{ chapterName }}</strong
      >.
    </p>
    <div class="commitments">
      <FormCheckBox
        v-for="commitment in commitments"
        :key="commitment.key"
        v-model="checked[commitment.key]"
        :name="`renewal-${commitment.key}`"
        :label="commitment.label"
      />
    </div>
    <div class="actions">
      <LargeButton
        :showArrow="false"
        variant="secondary"
        data-testid="accept-presidency-cancel"
        @click="onCancel"
        >Cancel</LargeButton
      >
      <LargeButton
        :showArrow="false"
        variant="primary-blue"
        data-testid="accept-presidency-accept"
        :disabled="!canAccept"
        @click="onAccept"
        >{{
          confirmReturn ? 'Confirm return' : 'Accept the presidency'
        }}</LargeButton
      >
    </div>
  </div>
</template>

<style lang="scss" scoped>
.accept-presidency {
  text-align: left;
  @include nths-answer-copy;
}
.commitments {
  display: flex;
  flex-direction: column;
  margin-top: 12px;
}
</style>
