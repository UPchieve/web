<template>
  <!-- TODO: Just bring button-template into this component and
             make HyperlinkButton a variant.
  -->
  <button-template
    :variant="variant"
    :routeTo="routeTo"
    :class="buttonClasses"
    :showArrow="showArrow"
    :arrowDirection="arrowDirection"
    :buttonType="buttonType"
    :target="target"
    @click="(event) => $emit('click', event)"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
    <slot />
  </button-template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ButtonTemplate from './ButtonTemplate.vue'

const props = withDefaults(
  defineProps<{
    primary?: boolean
    reverse?: boolean
    variant?: string
    routeTo?: string
    showArrow?: boolean
    arrowDirection?: 'right' | 'left'
    buttonType?: 'button' | 'submit' | 'reset'
    target?: string
  }>(),
  {
    variant: 'secondary',
    showArrow: true,
    arrowDirection: 'right',
    buttonType: 'button',
    target: '_self',
  }
)

defineEmits<{
  click: [event?: MouseEvent]
}>()

const buttonClasses = computed(() => {
  if (props.primary) {
    // eslint-disable-next-line no-console
    console.warn('LargeButton: `primary` is deprecated, use `variant` instead')
  }
  const base = props.primary
    ? `LargeButton-primary`
    : `LargeButton-${props.variant}`
  return {
    [base]: true,
    [`${base}--reverse`]: props.reverse,
  }
})
</script>

<style lang="scss" scoped>
%LargeButton {
  border: 1px solid rgba(0, 0, 0, 0); // for consistent button size
  border-radius: 20px;
  padding: 9px 23px; // subtracted 1px for border
  display: inline-flex;
}

.LargeButton-primary {
  @extend %LargeButton;

  background: $c-success-green;
  color: white;

  &:hover {
    background: darken($c-success-green, 5%);
    color: $c-background-grey;
  }

  &:disabled {
    background: $c-background-grey;
    color: $c-disabled-grey;
  }

  &--reverse {
    background: white;
    color: $c-success-green;
  }
}

.LargeButton-primary-blue {
  @extend %LargeButton;

  background: $c-information-blue;
  color: white;

  &:hover {
    background: darken($c-information-blue, 5%);
    color: $c-background-grey;
  }

  &:disabled {
    background: $c-background-grey;
    color: $c-disabled-grey;
  }

  &--reverse {
    background: white;
    color: $c-information-blue;
  }
}

.LargeButton-outlined {
  @extend %LargeButton;

  background: white;
  border-color: $c-information-blue;
  color: $c-information-blue;

  &:hover,
  &:active {
    background: lighten($c-information-blue, 50%);
    color: $c-information-blue;
  }

  &:disabled {
    background: $c-background-grey;
    border-color: $c-disabled-grey;
    color: $c-disabled-grey;
  }
}

.LargeButton-secondary {
  @extend %LargeButton;

  background: white;
  border-color: $c-border-grey;
  color: $c-soft-black;

  &:hover {
    border-color: $c-soft-black;
  }

  &:disabled {
    background: $c-background-grey;
    border-color: $c-background-grey;
    color: $c-disabled-grey;
  }

  &--reverse {
    border-color: white;
  }
}

.LargeButton-tertiary {
  @extend %LargeButton;

  background: white;
  color: $c-soft-black;

  &:hover {
    background: $c-background-grey;
  }

  &:disabled {
    background: $c-background-grey;
    border-color: $c-background-grey;
    color: $c-disabled-grey;
  }

  &--reverse {
    background: $c-background-grey;
  }
}

.LargeButton-danger {
  @extend %LargeButton;

  background: $c-error-red;
  color: white;

  &:hover {
    background: darken($c-error-red, 20%);
  }

  &:disabled {
    background: $c-background-grey;
    border-color: $c-background-grey;
    color: $c-disabled-grey;
  }

  &--reverse {
    background: white;
    border-color: $c-error-red;
    color: $c-error-red;

    &:hover {
      background: lighten($c-error-red, 55%);
      color: $c-error-red;
    }

    &:disabled {
      background: $c-background-grey;
      border-color: $c-background-grey;
      color: $c-disabled-grey;
    }
  }
}

.LargeButton-link-style {
  @extend %LargeButton;

  border: none;
  color: $c-soft-black;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }

  &:disabled {
    color: $c-disabled-grey;
    cursor: default;
  }
}
</style>
