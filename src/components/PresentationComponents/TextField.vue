<template>
  <div class="uc-form-element w-full" v-bind="wrapperAttrs()">
    <div class="uc-row justify-between">
      <label :for="inputId()" :class="{ error: errorMessage }">
        <slot name="label">{{ label }}</slot>
      </label>
      <div
        v-if="errorMessage"
        class="error-caption"
        data-testid="text-field-error"
      >
        {{ errorMessage }}
      </div>
    </div>
    <div class="text-field-input">
      <input
        v-model="model"
        :type="inputType()"
        class="uc-form-text-input"
        :class="{
          'uc-form-text-input-invalid': errorMessage,
          'has-append': $slots.append,
        }"
        autocomplete="off"
        v-bind="inputAttrs()"
      />
      <div v-if="$slots.append" class="text-field-append">
        <slot name="append" />
      </div>
    </div>
    <div v-if="metadata" class="metadata">
      {{ metadata }}
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useInputAttrs } from '@/composables/useInputAttrs'

defineOptions({ inheritAttrs: false })

const model = defineModel<string | number>({ default: '' })

defineProps<{
  label?: string
  errorMessage?: string
  metadata?: string
}>()

const { attrs, wrapperAttrs, inputAttrs, inputId } = useInputAttrs(['type'])

function inputType() {
  return (attrs.type as string) ?? 'text'
}
</script>

<style lang="scss" scoped>
.text-field-input {
  @include flex-container(column);
  position: relative;
}

.has-append {
  // stylelint-disable-next-line scale-unlimited/declaration-strict-value
  padding-right: 36px;
}

.text-field-append {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 8px;
  display: flex;
  align-items: center;
}
</style>
