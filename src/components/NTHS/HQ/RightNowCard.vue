<script setup lang="ts">
import { RouterLink } from 'vue-router'
import Spinner from '@/components/Spinner.vue'
import type { NTHSChecklistItemPublic } from '@upchieve/api-contracts/nths-checklist'
import { NTHS_ROUTES } from '@/views/NTHS/nths-route-helpers'

defineProps<{
  item?: NTHSChecklistItemPublic
  isLoading?: boolean
  isSuggestion?: boolean
}>()
</script>

<template>
  <div
    v-if="isLoading"
    class="loading"
    role="status"
    aria-label="Loading your next step"
    data-testid="right-now-loading"
  >
    <Spinner aria-hidden="true" :width="32" :height="32" :thickness="4" />
  </div>
  <section
    v-else-if="item"
    class="right-now"
    aria-labelledby="right-now-title"
    data-testid="right-now"
  >
    <h2 id="right-now-title" class="eyebrow">
      {{ isSuggestion ? 'Keep it going' : 'Right now' }}
    </h2>
    <p class="big" data-testid="right-now-line">{{ item.title }}</p>
    <p v-if="item.description" class="description">{{ item.description }}</p>
    <RouterLink
      class="more"
      :to="{ path: NTHS_ROUTES.toDo, query: { task: item.key } }"
      data-testid="right-now-task"
    >
      See what to do <span aria-hidden="true">→</span>
    </RouterLink>
  </section>
</template>

<style scoped lang="scss">
.right-now {
  @include nths-card;
}
.eyebrow {
  @include nths-card-eyebrow;
  color: $c-nths-alert-red;
  margin: 0;
}
.big {
  font-size: 22px;
  font-weight: 500;
  line-height: 1.3;
  margin: 10px 0 16px;
}
.description {
  color: $c-secondary-grey;
  margin: 0 0 16px;
}
.more {
  display: inline-block;
  font-size: 14px;
  color: $c-information-blue;
}
.loading {
  @include nths-skeleton;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 196px;
}
</style>
