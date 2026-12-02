<template>
  <modal :closeModal="close">
    <div class="uc-row justify-between mb-4">
      <h1>Edit Class</h1>
      <button
        type="button"
        @click="deactivateClass()"
        class="uc-row items-center archive-btn"
      >
        <archive-icon class="archive-icon mr-1" /><span>Archive</span>
      </button>
    </div>
    <FormInput
      v-model="className"
      placeholder="Class Name"
      label="Class Name"
    />
    <FormSelect
      v-model="currentTopic"
      label="Subject"
      name="topic"
      optionTextField="displayName"
      :options="topics"
    />
    <div class="buttons-container">
      <button
        type="button"
        class="uc-form-button cancel-button"
        @click="close()"
      >
        Cancel
      </button>
      <button
        type="button"
        class="uc-form-button"
        @click="accept()"
        :disabled="!isFormValid"
      >
        Save Changes
      </button>
    </div>
  </modal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useSubjectsStore } from '@/stores/subjects'
import { useAppModalStore } from '@/stores/app/modal'
// TODO: Merge this component with 'CreateTeacherClassModal'.
import FormInput from '@/components/FormInput.vue'
import Modal from '@/components/Modal.vue'
import FormSelect from '@/components/FormInputs/FormSelect.vue'
import ArchiveIcon from '@/assets/archive.svg'
import type { TeacherClassPublic } from '@/types/teachers'
import type { TopicPublic } from '@/types/subjects'

const props = defineProps<{
  modalData: {
    classInfo: TeacherClassPublic
    updateTeacherClass: (data: {
      classData: { id: string; className: string; topicId: number }
    }) => void
    deactivateTeacherClass: (data: { id: string }) => void
  }
}>()

const { hide: hideAppModal } = useAppModalStore()
const { topics } = storeToRefs(useSubjectsStore())

const className = ref(props.modalData.classInfo.name)
const currentTopic = ref<Pick<TopicPublic, 'id' | 'displayName'> | undefined>(
  topics.value.filter(
    (topic) => topic.id === props.modalData.classInfo.topicId
  )[0]
)

const isFormValid = computed(() => currentTopic.value && className.value)

function close() {
  hideAppModal()
}

function accept() {
  if (!currentTopic.value) return
  props.modalData.updateTeacherClass({
    classData: {
      id: props.modalData.classInfo.id,
      className: className.value,
      topicId: currentTopic.value.id,
    },
  })
  hideAppModal()
}

function deactivateClass() {
  props.modalData.deactivateTeacherClass({ id: props.modalData.classInfo.id })
  hideAppModal()
}
</script>

<style lang="scss" scoped>
h1 {
  font-size: 24px;
  font-weight: 500;
  margin: 0;
}

.archive-btn {
  color: $c-soft-black;
  font-size: 16px;
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.archive-icon {
  max-height: 20px;
}

.buttons-container {
  @include flex-container(row, flex-end);
  gap: 20px;
  margin-top: 20px;

  button {
    font-size: 16px;
    font-weight: 500;
    padding: 12px 24px;
    width: fit-content;

    &.cancel-button {
      background-color: #fff;
      border: 1px solid $c-secondary-grey;
      color: $c-soft-black;
    }
  }
}
</style>
