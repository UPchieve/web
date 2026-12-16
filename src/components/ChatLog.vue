<template>
  <div class="chat">
    <div class="chat-header">
      <component
        class="chat-header__avatar"
        :is="isVolunteer ? StudentIcon : VolunteerIcon"
      />
      <div class="chat-header__title">Session Chat</div>
    </div>
    <div class="chat-contents">
      <div
        v-for="(message, index) in messages"
        :class="messageAlignment(message)"
        class="message"
        :key="`message-${index}`"
      >
        <component
          class="avatar"
          :is="avatar(message)"
          v-if="message.user !== user.id"
        />
        <div class="contents" :class="messageStyling(message)">
          <span v-if="message.type === 'voice'"
            ><voice-message :message="message"></voice-message
          ></span>
          <span
            v-else-if="message.contents?.startsWith('LATEX:')"
            v-html="renderLatex(message.contents)"
          ></span>
          <message-translation v-else :message="message" />
        </div>
        <div class="time">
          {{ formatTime(message.createdAt) }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import getChatAvatar from '@/utils/get-chat-avatar'
import StudentIcon from '@/assets/user_avatars/student-icon.svg?skipsvgo'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg?skipsvgo'
import { useUserStore } from '@/stores/user'
import { dayjs } from '@/utils/time-utils'
import VoiceMessage from '@/components/VoiceMessaging/VoiceMessage.vue'
import MessageTranslation from '@/views/SessionView/SessionChat/MessageTranslation.vue'
import { renderLatex } from '@/utils/chatbot-utils'
import type { ChatLogMessage } from '@/types/sessions'
import type { Uuid } from '@/types/shared'

const MESSAGE_ALIGNMENT = {
  LEFT: 'left',
  RIGHT: 'right',
}

const props = defineProps<{
  messages: ChatLogMessage[]
  studentId?: Uuid
  volunteerId?: Uuid
}>()

const { user, isVolunteer } = storeToRefs(useUserStore())

function formatTime(createdAt: string) {
  return dayjs(createdAt).format('h:mm a')
}

function messageAlignment(message: ChatLogMessage) {
  return message.user === user.value.id
    ? MESSAGE_ALIGNMENT.RIGHT
    : MESSAGE_ALIGNMENT.LEFT
}

function avatar(message: ChatLogMessage) {
  return getChatAvatar(message.user, props.studentId, props.volunteerId)
}

function messageStyling(message: ChatLogMessage) {
  const isStudentMessage = message.user === props.studentId
  const isVolunteerMessage = message.user === props.volunteerId
  if (!isStudentMessage && !isVolunteerMessage) return 'contents--chat-bot'
  return ''
}
</script>

<style lang="scss" scoped>
.chat-contents {
  position: relative;
  background-color: $upchieve-white;
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow-y: auto;
  height: 700px;
  border-radius: 0px 0px 8px 8px;
}

.chat {
  max-width: 500px;

  @include breakpoint-below('large') {
    max-width: unset;
  }
}

.chat-header {
  background-color: $c-information-blue;
  padding: 21px;
  text-align: left;
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
  border-radius: 8px 8px 0px 0px;

  &__avatar {
    width: 40px;
    height: 40px;
  }

  &__title {
    font-weight: 600;
    font-size: 18px;
    color: #fff;
    margin-left: 1em;
  }
}

.message {
  position: relative;
  padding: 1.5em;
  display: flex;
  justify-content: flex-start;

  /* Safari needs this specified to lay out the message divs properly. */
  flex-shrink: 0;
}

.left {
  .time {
    margin-left: 44px;
  }
}

.right {
  flex-direction: row-reverse;

  .contents {
    background-color: $c-background-blue;
  }
}

.avatar {
  width: 32px;
  height: 32px;
  margin-top: 0.3125em;
  border-radius: 16px;
  margin-right: 0.75em;
}

.time {
  font-size: 14px;
  font-weight: 500;
  color: #73737a;
  position: absolute;
  bottom: 0;
}

.contents {
  text-align: left;
  padding: 0.625em 0.875em;
  overflow-wrap: break-word;
  background-color: $c-background-grey;
  border-radius: 20px;
  max-width: 80%;
  white-space: pre-line;

  &--chat-bot {
    background-color: $upchieve-chat-bot-green;
  }
}
</style>
