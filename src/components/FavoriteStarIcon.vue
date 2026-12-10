<script lang="ts" setup>
import { computed } from 'vue'
import StarIcon from '@/assets/icons/star_icon.svg'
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
  <component
    :is="active ? StarIconFilled : StarIcon"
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
}
</style>
