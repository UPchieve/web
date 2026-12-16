<script lang="ts" setup>
import { computed } from 'vue'
import { useAppStore } from '@/stores/app'

const props = defineProps<{ currentPage: number; totalPages: number }>()
defineEmits<{ change: [page: number] }>()

const appStore = useAppStore()
const isMobileMode = computed(() => appStore.mobileMode)

const range = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => from + i)

// At most 6 slots (5 on mobile): first, last, pages near the current one, and "…" for skipped pages
const pages = computed<(number | '…')[]>(() => {
  const { currentPage: c, totalPages: t } = props
  const max = appStore.mobileMode ? 5 : 6
  if (t <= max) return range(1, t)
  if (c <= 3) return [...range(1, max - 2), '…', t]
  if (c >= t - (max - 3)) return [1, '…', ...range(t - (max - 3), max - 2)]
  return [1, '…', ...range(c, max - 4), '…', t]
})
</script>

<template>
  <nav class="pagination" aria-label="Pagination">
    <button
      type="button"
      class="pagination__btn pagination__btn--step"
      :class="{ 'pagination__btn--icon': isMobileMode }"
      aria-label="Previous page"
      :disabled="currentPage <= 1"
      @click="$emit('change', currentPage - 1)"
    >
      ‹<span v-if="!isMobileMode"> Previous</span>
    </button>
    <template v-for="(page, i) in pages" :key="i">
      <span v-if="page === '…'" class="pagination__ellipsis">…</span>
      <button
        v-else
        type="button"
        class="pagination__btn"
        :class="{ 'pagination__btn--active': page === currentPage }"
        :aria-current="page === currentPage ? 'page' : undefined"
        @click="page !== currentPage && $emit('change', page)"
      >
        {{ page }}
      </button>
    </template>
    <button
      type="button"
      class="pagination__btn pagination__btn--step"
      :class="{ 'pagination__btn--icon': isMobileMode }"
      aria-label="Next page"
      :disabled="currentPage >= totalPages"
      @click="$emit('change', currentPage + 1)"
    >
      <span v-if="!isMobileMode">Next </span>›
    </button>
  </nav>
</template>

<style lang="scss" scoped>
.pagination {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 1em 0;

  &__ellipsis {
    align-self: center;
    color: $c-soft-black;
  }

  &__btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid $c-border-grey;
    background: white;
    color: $c-soft-black;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    padding: 0;

    &--step {
      width: auto;
      height: auto;
      border-radius: 24px;
      padding: 0 1.2em;
      color: $c-information-blue;
    }

    &--icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      padding: 0;
    }

    &--active {
      background: $c-information-blue;
      border-color: $c-information-blue;
      color: white;
    }

    &:disabled {
      background: $c-background-grey;
      border-color: $c-disabled-grey;
      color: $c-disabled-grey;
      cursor: default;
    }
  }
}
</style>
