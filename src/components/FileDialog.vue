<template>
  <input
    ref="fileInput"
    type="file"
    class="hidden-file-input"
    :accept="accept"
    :multiple="multiple"
    @change="handleFileSelect"
    :disabled="disabled"
  />
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'

const props = withDefaults(
  defineProps<{
    accept: string
    multiple?: boolean
    maxFileSizeBytes?: number
    disabled?: boolean
  }>(),
  { multiple: false, disabled: false }
)

type FileInputChangeEvent = Event & { target: HTMLInputElement }

function isInputEvent(event: Event): event is FileInputChangeEvent {
  return event.target instanceof HTMLInputElement
}

const emit = defineEmits<{
  'file-selected': [
    payload: {
      dialogOpeningEvent: Event | null | undefined
      fileSelectionEvent: FileInputChangeEvent
      files: File[]
    },
  ]
  'file-too-large': [files: File[]]
}>()

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

let dialogOpeningEvent: Event | null | undefined = null

function openFileDialog(event?: Event) {
  dialogOpeningEvent = event
  fileInput.value?.click()
}

function handleFileSelect(event: Event) {
  if (!isInputEvent(event)) return
  const files = Array.from(event.target.files ?? [])

  if (props.maxFileSizeBytes) {
    const maxFileSizeBytes = props.maxFileSizeBytes
    const oversizedFiles = files.filter((file) => file.size > maxFileSizeBytes)

    if (oversizedFiles.length > 0) {
      emit('file-too-large', oversizedFiles)
      return
    }
  }

  emit('file-selected', {
    dialogOpeningEvent,
    fileSelectionEvent: event,
    files,
  })
}

defineExpose({ openFileDialog })
</script>

<style lang="scss">
.hidden-file-input {
  display: none !important;
}
</style>
