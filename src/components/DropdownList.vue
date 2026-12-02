<template>
  <div class="DropdownList">
    <label
      :for="id"
      class="DropdownList-label"
      :class="{ 'DropdownList-label--disabled': disabled }"
      >{{ label }}</label
    >

    <select
      :id="id"
      autocomplete="off"
      data-testid="dropdown-select"
      class="DropdownList-select"
      :disabled="disabled"
      :value="modelValue"
      @input="onInput"
    >
      <option v-if="disabledOption" selected disabled value>
        {{ disabledOption }}
      </option>
      <option v-for="(option, index) in options" :key="index" :value="option">
        {{ optionDisplay?.[option] || option }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
defineOptions({ compatConfig: { COMPONENT_V_MODEL: false } })

defineProps<{
  id?: string
  label?: string
  modelValue?: string
  disabled?: boolean
  disabledOption?: string
  options?: string[]
  optionDisplay?: Record<string, string>
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value)
}
</script>

<style lang="scss" scoped>
.DropdownList {
  @include flex-container(column, initial, flex-start);
  color: $c-soft-black;
  max-width: 560px;
}

.DropdownList-label {
  @include font-category('subheading');
  margin-bottom: 16px;

  &--disabled {
    color: $c-disabled-grey;
  }
}

.DropdownList-select {
  @include font-category('body');

  background: white;
  border: 1px solid $c-border-grey;
  border-radius: 4px;
  width: 100%;
  padding: 10px 16px;

  &:disabled {
    color: $c-disabled-grey;
  }
}
</style>
