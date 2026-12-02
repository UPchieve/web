<template>
  <CheckboxField
    :id="name"
    :name="name"
    :label="label"
    :variant="variant"
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    :required="isRequired"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useVuelidate } from '@vuelidate/core'
import { requiredIf, sameAs } from '@vuelidate/validators'
import CheckboxField from '@/components/PresentationComponents/CheckboxField.vue'

const props = withDefaults(
  defineProps<{
    isRequired?: boolean
    label: string
    name?: string
    modelValue?: boolean
    variant?: 'primary' | 'secondary'
  }>(),
  {
    isRequired: true,
    name: 'checkbox',
    modelValue: false,
    variant: 'primary',
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const rules = computed(() => ({
  modelValue: {
    required: requiredIf(props.isRequired),
    // Vuelidate's `required` accepts `false`, so a required checkbox also has
    // to be checked. Optional checkboxes can be left unchecked.
    ...(props.isRequired ? { sameAs: sameAs(true) } : {}),
  },
}))

useVuelidate(rules, props)
</script>
