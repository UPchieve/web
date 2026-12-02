<template>
  <div class="chat-log">
    <div class="chat-log__header">
      <div v-if="student">
        <student-icon class="chat-log__icon" /> {{ student.firstname }}
      </div>
      <div v-if="volunteer">
        <volunteer-icon class="chat-log__icon" /> {{ volunteer.firstname }}
      </div>
    </div>
    <div class="chat-log__messages-container">
      <!-- TODO: use session chat component when it is created -->
      <chat-message
        v-for="message in messages"
        :message="message"
        :key="`message-${message.user}-${message.createdAt}`"
        class="chat-log__message"
        :class="{
          'chat-log__message--right':
            volunteer && message.user === volunteer.id,
        }"
        :studentId="student.id"
        :volunteerId="volunteer?.id"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SessionUserInfoPublic } from '@upchieve/api-contracts/sessions'
import type { ChatLogMessage } from '@/types/sessions'
import ChatMessage from './ChatMessage.vue'
import StudentIcon from '@/assets/user_avatars/student-icon.svg'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg'

type ChatParticipant = Pick<SessionUserInfoPublic, 'id' | 'firstname'>

defineOptions({ name: 'ChatLog' })

defineProps<{
  messages: ChatLogMessage[]
  student: ChatParticipant
  volunteer?: ChatParticipant
}>()
</script>

<style lang="scss" scoped>
.chat-log {
  min-width: 300px;
  width: 100%;
  max-width: 400px;
  font-size: 14px;

  &__header {
    display: flex;
    justify-content: space-between;
    margin: 10px 0;
  }

  &__messages-container {
    display: flex;
    flex-direction: column;
    max-height: 350px;
    overflow-y: scroll;
  }

  &__message {
    align-self: flex-start;
    margin: 1em 0;

    &--right {
      align-self: flex-end;
      text-align: right;
    }
  }

  &__icon {
    width: 30px;
    height: 30px;
  }
}
</style>
