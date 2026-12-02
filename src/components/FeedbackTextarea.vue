<template>
  <textarea
    autocomplete="off"
    class="feedback__textarea"
    @input="onInput"
  ></textarea>
</template>

<script setup lang="ts">
defineOptions({ name: 'FeedbackTextarea' })

defineProps<{
  id: string
}>()

const emit = defineEmits<{
  input: [value: string]
}>()

function onInput(event: Event) {
  emit('input', (event.target as HTMLTextAreaElement).value)
}
</script>

<style lang="scss" scoped>
.feedback {
  &__textarea {
    width: 100%;
    height: 120px;
    border: 1px solid $c-border-grey;
    border-radius: 5px;
    padding: 1em;
    resize: none;
    &:focus {
      outline: none;
      border-color: $c-success-green;
    }
  }
}
</style>
