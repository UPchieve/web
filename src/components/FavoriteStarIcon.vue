<script lang="ts" setup>
import { computed } from 'vue'
import StarIconFilled from '@/assets/icons/star_icon_filled.svg'

const props = withDefaults(
  defineProps<{
    active?: boolean
    size?: number
  }>(),
  { active: true, size: 24 }
)

const sizeStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}))
</script>

<template>
  <StarIconFilled
    class="favorite-star"
    :class="{ 'favorite-star--active': active }"
    :style="sizeStyle"
    aria-hidden="true"
  />
</template>

<style lang="scss" scoped>
.favorite-star {
  display: block;
  flex-shrink: 0;
  overflow: visible;
  color: #fff;
  stroke: $c-soft-black;
  stroke-width: 0.5;
  stroke-linejoin: round;

  &--active {
    color: $c-college;
    filter: drop-shadow(1.5px 1.5px 0 $c-soft-black);
  }
}
</style>
