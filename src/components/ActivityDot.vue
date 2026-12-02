<template>
  <div
    class="activity-dot"
    :role="label ? 'img' : undefined"
    :aria-label="label"
  >
    <span v-if="total" class="activity-dot--total">{{ total }}</span>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'ActivityDot' })

defineProps<{
  total?: number
  label?: string
}>()
</script>

<style lang="scss" scoped>
.activity-dot {
  @include flex-container(row, center, center);
  width: 15px;
  height: 15px;
  background-color: $c-error-red;
  border-radius: 50%;
  text-align: center;

  &--total {
    color: $upchieve-white;
    font-size: 11px;
  }
}
</style>
