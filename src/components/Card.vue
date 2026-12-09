<script lang="ts" setup>
import CrossIcon from '@/assets/heavy-cross.svg'

export type DismissOptions = {
  onDismiss: () => void
}

export type CardProps = {
  title?: string
  subtitle?: string
  dismissOptions?: DismissOptions
  headingAlign?: 'center' | 'left'
}
const props = withDefaults(defineProps<CardProps>(), {
  headingAlign: 'center',
})
</script>

<template>
  <div class="card-main">
    <div
      v-if="props.dismissOptions"
      class="dismiss-button"
      type="button"
      @click="props.dismissOptions.onDismiss"
    >
      <CrossIcon class="dismiss-icon" />
    </div>
    <slot name="icon" />
    <div
      class="heading-container"
      :class="{ 'heading-container--left': props.headingAlign === 'left' }"
    >
      <slot name="top-controls" />
      <div class="header">
        <slot name="header" :title="props.title">
          <div v-if="props.title" class="title">{{ props.title }}</div>
        </slot>
      </div>
      <div v-if="props.subtitle" class="subtitle">{{ props.subtitle }}</div>
    </div>
    <slot name="content" />
  </div>
</template>

<style lang="scss" scoped>
.card-main {
  background: #fff;
  border-radius: 8px;
  padding: 22px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.heading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-bottom: 16px;
  gap: 8px;
  width: 90%;

  .header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
  }

  .title,
  :slotted(.title) {
    @include font-category('display-small');
    text-align: center;
  }

  .subtitle {
    @include font-category('body');
    color: $c-secondary-grey;
    text-align: center;
  }

  &--left {
    align-items: flex-start;

    .header {
      justify-content: flex-start;
    }

    .title,
    :slotted(.title),
    .subtitle {
      text-align: left;
    }
  }
}

.dismiss-button {
  display: flex;
  flex-direction: column;
  margin-right: 3%;
  align-self: flex-end;
}

.dismiss-icon :deep(path) {
  stroke-width: 2;
}
</style>
