<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAppStore } from '@/stores/app'

const props = defineProps<{ currentPage: number; totalPages: number }>()
defineEmits<{
  change: [page: number, control: 'previous' | 'next' | 'number']
}>()

const appStore = useAppStore()
const route = useRoute()

const linkTo = (page: number) => ({ query: { ...route.query, page } })

const canStepTo = (page: number) => page >= 1 && page <= props.totalPages
const stepAttrs = (page: number) =>
  canStepTo(page)
    ? {
        to: linkTo(page),
        activeClass: '',
        exactActiveClass: '',
        'aria-current': undefined,
      }
    : { role: 'link', 'aria-disabled': 'true' }

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => from + i)

// At most 6 slots (5 on mobile): first, last, pages near the current one, and "…" for skipped pages
const pages = computed<(number | '…')[]>(() => {
  const { currentPage, totalPages } = props
  const max = appStore.mobileMode ? 5 : 6
  if (totalPages <= max) return range(1, totalPages)
  if (currentPage <= 3) return [...range(1, max - 2), '…', totalPages]
  if (currentPage >= totalPages - (max - 3))
    return [1, '…', ...range(totalPages - (max - 3), max - 2)]
  return [1, '…', ...range(currentPage, max - 4), '…', totalPages]
})
</script>

<template>
  <nav class="pagination" aria-label="Pagination">
    <component
      :is="canStepTo(currentPage - 1) ? RouterLink : 'a'"
      v-bind="stepAttrs(currentPage - 1)"
      class="pagination__btn pagination__btn--step"
      aria-label="Previous page"
      @click="
        canStepTo(currentPage - 1) &&
        $emit('change', currentPage - 1, 'previous')
      "
    >
      ‹<span class="pagination__label">Previous</span>
    </component>
    <template
      v-for="(page, i) in pages"
      :key="page === '…' ? `gap-${i}` : page"
    >
      <span v-if="page === '…'" class="pagination__ellipsis">…</span>
      <router-link
        v-else
        :to="linkTo(page)"
        active-class=""
        exact-active-class=""
        class="pagination__btn"
        :class="{ 'pagination__btn--active': page === currentPage }"
        :aria-current="page === currentPage ? 'page' : undefined"
        @click="page !== currentPage && $emit('change', page, 'number')"
      >
        {{ page }}
      </router-link>
    </template>
    <component
      :is="canStepTo(currentPage + 1) ? RouterLink : 'a'"
      v-bind="stepAttrs(currentPage + 1)"
      class="pagination__btn pagination__btn--step"
      aria-label="Next page"
      @click="
        canStepTo(currentPage + 1) && $emit('change', currentPage + 1, 'next')
      "
    >
      <span class="pagination__label">Next</span>›
    </component>
  </nav>
</template>

<style lang="scss" scoped>
.pagination {
  display: flex;
  justify-content: flex-end;
  gap: $spacing-xs;
  padding: $spacing-sm 0;

  @include breakpoint-below('small') {
    gap: calc($spacing-xs / 2);
  }

  &__label {
    display: none;

    @include breakpoint-above('large') {
      display: inline;
    }
  }

  &__ellipsis {
    align-self: center;
    color: $c-soft-black;
  }

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: $radius-round;
    border: 1px solid $c-border-grey;
    background: $upchieve-white;
    color: $c-soft-black;
    @include font-category('helper-text');
    font-weight: $font-weight-medium;
    cursor: pointer;
    padding: 0;
    text-decoration: none;

    &--step {
      gap: calc($spacing-xs / 2);
      color: $c-information-blue;

      @include breakpoint-above('large') {
        width: auto;
        border-radius: $radius-lg;
        padding: 0 $spacing-sm;
        white-space: nowrap;
      }
    }

    &--active {
      background: $c-information-blue;
      border-color: $c-information-blue;
      color: $upchieve-white;
    }

    &[aria-disabled='true'] {
      background: $c-background-grey;
      border-color: $c-disabled-grey;
      color: $c-disabled-grey;
      cursor: default;
    }
  }
}
</style>
