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
      <star-icon-filled aria-hidden="true" />
    </button>
    <star-icon v-else :class="starClass" v-on:click="toggleFavoritedStatus" />
    <favorited-list-full-modal
      v-if="showFavoritedListFullModal"
      :closeModal="toggleFavoritedListFullModal"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import StarIcon from '@/assets/icons/star_icon.svg'
import StarIconFilled from '@/assets/icons/star_icon_filled.svg'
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
    isFavorite.value = response.isFavorite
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

function toggleFavoritedListFullModal() {
  showFavoritedListFullModal.value = !showFavoritedListFullModal.value
}
</script>

<style lang="scss">
.star-icon {
  &-favorited {
    cursor: pointer;
    fill: $c-success-green;
    transition: all 0.3s ease-in-out;

    & path {
      stroke: $c-success-green;
      fill: $c-success-green;
    }

    &:active {
      transform: scale(0.9);
    }

    &:hover path {
      stroke: $c-success-green;
      fill: $c-success-green;
    }
  }

  &-unfavorited {
    cursor: pointer;
    transition: all 0.3s ease-in-out;

    &:hover path {
      stroke: $c-success-green;
    }

    &:active {
      transform: scale(0.9);
    }
  }
}

.favorite-badge {
  display: flex;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  transition: transform 0.15s ease-in-out;
  color: #fff;

  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
    stroke: $c-soft-black;
    stroke-width: 0.5;
    stroke-linejoin: round;
  }

  &--active {
    color: $c-college;

    svg {
      filter: drop-shadow(1.5px 1.5px 0 $c-soft-black);
    }
  }

  &:active {
    transform: scale(0.9);
  }

  &:focus-visible {
    outline: 2px solid $c-information-blue;
    outline-offset: 2px;
    border-radius: 50%;
  }
}
</style>
