<template>
  <modal :closeModal="close">
    <h1>Student Completion</h1>
    <div
      class="student-completion-container"
      v-for="student in studentAssignmentCompletion"
      v-bind:key="student.first_name + student.last_name"
    >
      <div class="student-row">
        <span v-if="student.submitted_at" class="check-mark"
          ><Check
            class="check"
            :data-testid="
              student.first_name + student.last_name + '-checkmark'
            " /></span
        ><span v-else class="check-mark"></span
        ><span
          :data-testid="'student-' + student.first_name + student.last_name"
          >{{ student.first_name }} {{ student.last_name }}
          {{
            student.submitted_at
              ? `submitted on  ${formatTimestamp(student.submitted_at)}`
              : 'not submitted'
          }}</span
        >
      </div>
    </div>
  </modal>
</template>

<script setup lang="ts">
import { useAppModalStore } from '@/stores/app/modal'
import Modal from '@/components/Modal.vue'
import Check from '@/assets/check.svg'
import type { StudentAssignmentSubmissionPublic } from '@upchieve/api-contracts/assignments'
import type { ISODateString } from '@/types/shared'
import { dayjs } from '@/utils/time-utils'

const props = defineProps<{
  modalData: { studentCompletion: StudentAssignmentSubmissionPublic[] }
}>()

const { hide: close } = useAppModalStore()
const studentAssignmentCompletion = props.modalData.studentCompletion

function formatTimestamp(timestamp: ISODateString) {
  return dayjs(timestamp).format('MM/DD/YYYY')
}
</script>

<style lang="scss" scoped>
h1 {
  font-size: 20px;
  text-align: start;
}

.student-completion-container {
  @include flex-container(column, flex-start, flex-start);
}

.check-mark {
  display: table-cell;
  padding-right: 8px;
  width: 40px;
  text-align: center;
  height: 20px;
}

.student-row {
  @include flex-container(row, flex-start);
  word-wrap: break-word;
  overflow-wrap: break-word;
}
</style>
