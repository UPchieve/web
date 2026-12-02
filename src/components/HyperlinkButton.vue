<template>
  <button-template
    :primary="primary"
    :routeTo="routeTo"
    :class="buttonClasses"
    :showArrow="showArrow"
    :buttonType="buttonType"
    :bold="bold"
    :target="target"
    @click="$emit('click')"
  >
    <slot />
  </button-template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ButtonTemplate from './ButtonTemplate.vue'

const props = withDefaults(
  defineProps<{
    primary?: boolean
    dark?: boolean
    reverse?: boolean
    routeTo?: string
    bold?: boolean
    showArrow?: boolean
    buttonType?: 'button' | 'submit' | 'reset'
    target?: string
  }>(),
  { bold: false, showArrow: true, buttonType: 'button', target: '_blank' }
)

defineEmits<{
  click: []
}>()

const buttonClasses = computed(() => ({
  HyperlinkButton: true,
  'HyperlinkButton--dark': props.dark,
  'HyperlinkButton--reverse': props.reverse,
}))
</script>

<style lang="scss" scoped>
.HyperlinkButton {
  background: none;
  border: none;
  color: $c-success-green;

  &:disabled {
    color: $c-disabled-grey;
  }

  &--dark {
    color: $c-soft-black;
  }

  &--reverse {
    color: white;
  }
}
</style>
