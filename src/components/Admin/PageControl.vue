<template>
  <div class="page-control">
    <div class="page-control__left">
      <div
        v-if="!isFirstPage"
        class="page-control__button"
        @click="emit('previousPage')"
      >
        ← Previous
      </div>
    </div>
    <div class="page-control__center">
      <div v-if="showPageNumber" class="page-control__title">
        Page {{ page }}{{ total }}
      </div>
    </div>
    <div class="page-control__right">
      <div
        v-if="!isLastPage"
        class="page-control__button"
        @click="emit('nextPage')"
      >
        Next →
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

defineOptions({ name: 'PageControl' })

const props = withDefaults(
  defineProps<{
    page?: number
    totalCount?: number
    perPageLimit?: number
    isFirstPage?: boolean
    isLastPage?: boolean
    showPageNumber?: boolean
  }>(),
  { showPageNumber: true }
)

const emit = defineEmits<{
  nextPage: []
  previousPage: []
}>()

const total = computed(() => {
  if (!props.totalCount) return
  if (!props.perPageLimit) return ' / ' + props.totalCount + ' total'
  const totalPages = Math.ceil(props.totalCount / props.perPageLimit)
  return ' of ' + totalPages
})
</script>

<style lang="scss" scoped>
.page-control {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 5px;
  text-align: center;

  @include breakpoint-above('medium') {
    padding: 15px 25px;
  }

  &__title {
    font-size: 16px;
    font-weight: 500;
  }

  &__left,
  &__center,
  &__right {
    flex-basis: 33.33%;
  }

  &__left {
    text-align: left;
  }

  &__right {
    text-align: right;
  }

  &__button {
    display: inline-flex;
    color: #417db1;
    border-radius: 20px;
    padding: 5px 15px;
    cursor: pointer;

    &:hover {
      background: #f7fcfe;
    }
  }
}
</style>
