<template>
  <div v-if="selectable" :class="cellClasses" @click="$emit('click')">
    <ClockIcon v-if="flagged" class="Cell-icon clock-icon" />
  </div>
  <div v-else :class="cellClasses" @click="$emit('click')">
    {{ content }}
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ClockIcon from '@/assets/clock.svg'

const props = withDefaults(
  defineProps<{
    content?: string
    selectable?: boolean
    selected?: boolean
    flagged?: boolean
  }>(),
  {
    content: '',
    selectable: true,
    selected: false,
    flagged: false,
  }
)

defineEmits<{
  click: []
}>()

const cellClasses = computed(() => {
  const base = `Cell-${props.selectable ? 'selectable' : 'unselectable'}`
  return {
    [base]: true,
    [`${base}--selected`]: props.selected,
  }
})
</script>

<style lang="scss" scoped>
%Cell {
  @include font-category('body');
  border: 0.5px solid #cccccf;
  height: 62px;
  width: 108px;
  position: relative;
  background: none;
}

.Cell-icon {
  position: absolute;
  bottom: 5px;
  left: 5px;
}

.clock-icon {
  fill: currentColor;
  height: 20px;
  width: 20px;
}

.Cell-selectable {
  @extend %Cell;
  &--selected {
    background: $upchieve-green;
  }
}

.Cell-unselectable {
  @extend %Cell;

  display: flex;
  justify-content: center;
  align-items: flex-end;
}
</style>
