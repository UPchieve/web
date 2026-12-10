<template>
  <div>
    <button
      v-if="variant === 'badge'"
      type="button"
      class="favorite-badge"
      :class="{ 'favorite-badge--active': isFavorite }"
      :aria-pressed="isFavorite"
      :aria-label="`${isFavorite ? 'Unfavorite' : 'Favorite'} ${volunteerName}`"
      data-testid="favorite-badge"
      @click="toggleFavoritedStatus"
    >
      <favorite-star-icon
        :active="isFavorite"
        :size="26.95"
        class="favorite-toggle-star"
        :class="{ 'favorite-toggle-star--pop': isPopping }"
        @animationend="onStarAnimationEnd"
      />
    </button>
    <favorite-star-icon
      v-else
      :active="isFavorite"
      class="favorite-toggle-star"
      :class="[starClass, { 'favorite-toggle-star--pop': isPopping }]"
      v-on:click="toggleFavoritedStatus"
      @animationend="onStarAnimationEnd"
    />
    <favorited-list-full-modal
      v-if="showFavoritedListFullModal"
      :closeModal="toggleFavoritedListFullModal"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FavoriteStarIcon from '@/components/FavoriteStarIcon.vue'
import FavoritedListFullModal from '@/views/FavoritedListFullModal.vue'
import NetworkService, { isNetworkError } from '@/services/NetworkService'

const props = withDefaults(
  defineProps<{
    variant?: 'default' | 'badge'
    initialIsFavorite?: boolean
    volunteerName?: string
    volunteerId: string
    sessionId?: string
  }>(),
  {
    variant: 'default',
    initialIsFavorite: false,
    volunteerName: '',
    sessionId: '',
  }
)

const emit = defineEmits<{
  'change-favorited': [volunteerId: string, isFavorite: boolean]
  'error-favoriting': [error?: string]
}>()

const showFavoritedListFullModal = ref(false)
const isFavorite = ref(props.initialIsFavorite)
const isPopping = ref(false)

watch(
  () => props.initialIsFavorite,
  (newIsFavorite) => {
    isFavorite.value = newIsFavorite
  }
)

const starClass = computed(() =>
  isFavorite.value ? 'star-icon-favorited' : 'star-icon-unfavorited'
)

function hasSuccessFalse(body: unknown) {
  return typeof body === 'object' && body !== null && 'success' in body
    ? body.success === false
    : false
}

async function setIsFavorite(value: boolean) {
  try {
    const response = await NetworkService.updateFavoriteVolunteerStatus(
      props.volunteerId,
      { isFavorite: value }
    )
    const wasFavorite = isFavorite.value
    isFavorite.value = response.isFavorite
    // Pop only when the star becomes newly filled
    if (!wasFavorite && isFavorite.value) isPopping.value = true
    emit('change-favorited', props.volunteerId, isFavorite.value)
  } catch (error) {
    if (!isNetworkError(error) || error.status === undefined) throw error
    if (hasSuccessFalse(error.responseData)) {
      showFavoritedListFullModal.value = true
    } else {
      emit('error-favoriting', error.serverMessage)
    }
  }
}

async function toggleFavoritedStatus() {
  if (isFavorite.value) {
    await setIsFavorite(false)
    return
  }
  const { remaining } = await NetworkService.getRemainingFavoriteVolunteers()
  if (remaining > 0) setIsFavorite(true)
  else toggleFavoritedListFullModal()
}

function onStarAnimationEnd(event: AnimationEvent) {
  if (event.animationName === 'favorite-star-pop') isPopping.value = false
}

function toggleFavoritedListFullModal() {
  showFavoritedListFullModal.value = !showFavoritedListFullModal.value
}
</script>

<style lang="scss">
.star-icon-favorited,
.star-icon-unfavorited {
  cursor: pointer;
}

.favorite-badge {
  position: relative;
  display: flex;
  width: 26.95px;
  height: 26.95px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;

  &::before {
    content: '';
    position: absolute;
    inset: -9px;
  }

  &:focus-visible {
    outline: 2px solid $c-information-blue;
    outline-offset: 2px;
    border-radius: 50%;
  }
}

.favorite-badge:hover .favorite-toggle-star path:last-of-type,
.favorite-toggle-star:hover path:last-of-type {
  fill: $c-success-green;
}

@media (prefers-reduced-motion: no-preference) {
  .favorite-badge,
  .star-icon-favorited,
  .star-icon-unfavorited {
    transition: transform 0.2s ease;

    &:active {
      transform: scale(0.9);
    }
  }

  .favorite-toggle-star path:last-of-type {
    transition: fill 0.2s ease;
  }

  .favorite-badge:hover .favorite-toggle-star:not(.favorite-toggle-star--pop),
  .favorite-toggle-star:hover:not(.favorite-toggle-star--pop) {
    animation: favorite-star-wiggle 0.5s ease-in-out;
  }

  .favorite-toggle-star--pop {
    animation: favorite-star-pop 0.35s ease-out;
  }
}

@keyframes favorite-star-pop {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.35) rotate(-8deg);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes favorite-star-wiggle {
  0% {
    transform: rotate(0);
  }
  20% {
    transform: rotate(-14deg) scale(1.08);
  }
  45% {
    transform: rotate(11deg) scale(1.08);
  }
  70% {
    transform: rotate(-6deg);
  }
  100% {
    transform: rotate(0);
  }
}
</style>
