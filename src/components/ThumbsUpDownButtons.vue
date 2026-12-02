<template>
  <div class="thumbs-up-down-container">
    <button
      type="button"
      @click="onClick('up')"
      class="thumbs-btn up"
      :class="{ selected: isThumbsUpSelected }"
      data-testid="high-rating-btn"
    >
      <ThumbsUpIcon />
    </button>
    <button
      type="button"
      @click="onClick('down')"
      class="thumbs-btn down"
      :class="{ selected: isThumbsDownSelected }"
      data-testid="low-rating-btn"
    >
      <ThumbsDownIcon />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ThumbsUpIcon from '@/assets/thumbs-up.svg'
import ThumbsDownIcon from '@/assets/thumbs-down.svg'

const props = defineProps<{
  onClickThumbsUp?: () => void
  onClickThumbsDown?: () => void
}>()

const selection = ref<'up' | 'down'>()
const isThumbsUpSelected = computed(() => selection.value === 'up')
const isThumbsDownSelected = computed(() => selection.value === 'down')

function onClick(upOrDown: 'up' | 'down') {
  selection.value = upOrDown
  if (upOrDown === 'up' && props.onClickThumbsUp) {
    props.onClickThumbsUp()
  } else if (upOrDown === 'down' && props.onClickThumbsDown) {
    props.onClickThumbsDown()
  }
}
</script>

<style lang="scss">
.thumbs-btn {
  width: 60px;
  height: 60px;
  border-radius: 50%;

  svg {
    width: 50px;
    height: 50px;
    margin: auto;
  }

  &:hover {
    transform: scale(1.1);
  }
}

.up {
  padding-bottom: 5px;
  padding-left: 5px;

  &.selected {
    &:hover {
      transform: none;
    }

    background-color: lighten($color: $c-success-green, $amount: 40%);
    svg {
      & path {
        fill: $c-success-green;
      }
    }
  }
}

.down {
  padding-top: 5px;
  padding-right: 5px;

  &.selected {
    &:hover {
      transform: none;
    }

    background-color: lighten($color: $c-error-red, $amount: 30%);
    svg {
      & path {
        fill: $c-error-red;
      }
    }
  }
}
</style>
