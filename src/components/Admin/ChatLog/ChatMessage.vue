<template>
  <div class="chat-message">
    <div :class="message.user === volunteerId && 'chat-message--volunteer'">
      <component class="chat-message__avatar" :is="avatar" />
      <div v-if="message.type === 'voice'">
        <voice-message :message="message"></voice-message>
      </div>
      <div
        v-else-if="message.contents?.startsWith('LATEX:')"
        class="chat-message__content"
        v-html="renderLatex(message.contents)"
      ></div>
      <div v-else class="chat-message__content">{{ message.contents }}</div>
    </div>
    <div class="chat-message__timestamp">{{ timestamp }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ChatLogMessage } from '@/types/sessions'
import type { Uuid } from '@/types/shared'
import { dayjs } from '@/utils/time-utils'
import getChatAvatar from '@/utils/get-chat-avatar'
import VoiceMessage from '@/components/VoiceMessaging/VoiceMessage.vue'
import { renderLatex } from '@/utils/chatbot-utils'

defineOptions({ name: 'ChatMessage' })

const props = defineProps<{
  message: ChatLogMessage
  studentId: Uuid
  volunteerId?: Uuid
}>()

const timestamp = computed(() =>
  dayjs(props.message.createdAt).format('h:mm a')
)
const avatar = computed(() =>
  getChatAvatar(props.message.user, props.studentId, props.volunteerId)
)
</script>

<style lang="scss" scoped>
.chat-message {
  text-align: left;

  &__avatar {
    width: 32px;
    height: 32px;
    margin: 0 0.4em;
  }

  &__content {
    max-width: 250px;
    background: #eaffff;
    display: inline-flex;
    border-radius: 20px;
    padding: 5px 15px;
  }

  &__timestamp {
    font-size: 12px;
    color: #a9a9bb;
    padding: 0 10px;
  }

  &--volunteer {
    display: flex;
    flex-direction: row-reverse;
  }
}
</style>
