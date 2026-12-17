<script setup lang="ts">
import SpeakerFilledIcon from '@/assets/voice_message_icons/speaker-filled.svg'
import MessageTranslation from './MessageTranslation.vue'

const props = defineProps<{
  message: { [key: string]: any; contents: string }
  canListen?: boolean
}>()
const emit = defineEmits<{ (e: 'listen'): void }>()
</script>

<template>
  <div class="live-caption">
    <div class="live-caption-contents">
      <button
        v-if="props.canListen"
        type="button"
        class="listen-button"
        aria-label="Listen to live audio"
        @click="emit('listen')"
      >
        <speaker-filled-icon class="icon" />
      </button>
      <speaker-filled-icon v-else class="icon" />
      <message-translation class="message" :message="props.message" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.live-caption {
  max-width: 80%;
  display: inline;

  .live-caption-contents {
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding-right: 4px;
  }

  .message {
    vertical-align: top;
  }

  .icon {
    flex-shrink: 0;
  }

  .icon {
    filter: invert(0.7);
  }

  .listen-button {
    display: inline-flex;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .live-caption-name {
    font-weight: 600;
  }
}
</style>
