<template>
  <div class="dropdown">
    <div class="dropdown__toggle" @click="toggleDropdown" :style="toggleStyles">
      <div v-if="header" class="dropdown__header">
        {{ header }}
      </div>
      <slot name="header"></slot>
      <right-caret
        class="dropdown__caret"
        :class="{ 'dropdown__caret--open': isOpen }"
      />
    </div>

    <div class="dropdown__content" v-if="isOpen">
      <slot name="content"></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, type StyleValue } from 'vue'
import RightCaret from '@/assets/right-caret.svg'

withDefaults(
  defineProps<{
    header?: string
    toggleStyles?: StyleValue
  }>(),
  { header: '', toggleStyles: () => ({}) }
)

const emit = defineEmits<{
  toggled: [isOpen: boolean]
}>()

const isOpen = ref(false)

function toggleDropdown() {
  isOpen.value = !isOpen.value
  emit('toggled', isOpen.value)
}
</script>

<style lang="scss" scoped>
.dropdown {
  color: $c-soft-black;
  background-color: $upchieve-white;

  &__toggle {
    @include flex-container(row, space-between, center);
    padding-top: 0.6em;
    padding-bottom: 0.6em;
    cursor: pointer;
  }

  &__header {
    @include font-category('heading');
  }

  &__caret {
    &--open {
      transform: rotate(90deg);
    }
  }

  &__content:hover {
    cursor: initial;
  }
}
</style>
