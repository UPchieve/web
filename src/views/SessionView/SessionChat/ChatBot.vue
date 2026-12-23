<template>
  <div class="chat-bot">
    <div class="waiting-cards">
      <div
        class="waiting-cards__container"
        v-for="(botMsg, index) in sentBotMessages"
        :key="index"
      >
        <div class="avatar-container">
          <chat-bot-icon
            v-if="sentBotMessages.length - 1 === index"
            class="avatar"
          />
        </div>
        <p class="waiting-cards__message" v-if="!botMsg.hasHtml">
          {{ botMsg.msg }}
          <template v-if="botMsg.showSafetyNotice && showSafetyNotice">
            For your safety, we review every message. Please keep all
            communication on UPchieve.
          </template>
        </p>
        <p
          v-else
          v-html="botMsg.msg"
          class="waiting-cards__message waiting-cards__message--dark"
        ></p>
      </div>
    </div>
    <div
      class="waiting-cards"
      v-if="isStillMessaging || isFetchingIsSessionRecapEligible"
    >
      <div class="waiting-cards__container">
        <div class="avatar-container">
          <chat-bot-icon class="avatar" />
        </div>
        <div class="typing-indicator">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
import ChatBotIcon from '@/assets/chat-bot-icon.svg'
import LoggerService from '@/services/LoggerService'
import NetworkService from '@/services/NetworkService'
import SessionService from '@/services/SessionService'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import {
  getSessionEndDMsMessage,
  getSessionEndedMessage,
} from '@/utils/chatbot-utils'
import type { CurrentSessionPublic } from '@upchieve/api-contracts/sessions'

type BotMessage = {
  msg: string
  hasHtml?: boolean
  showSafetyNotice?: boolean
}

const props = withDefaults(
  defineProps<{
    currentSession: CurrentSessionPublic
    languages?: string[]
    isInRecap?: boolean
    isDisplayingLanguagesSpoken?: boolean
    isExclusiveSession?: boolean
    showSafetyNotice?: boolean
  }>(),
  {
    isInRecap: false,
    isDisplayingLanguagesSpoken: false,
    isExclusiveSession: false,
    showSafetyNotice: false,
  }
)

const emit = defineEmits<{
  'new-bot-message': []
  'recap-eligible': []
  'loading-chatbot-message': []
}>()

const router = useRouter()
const { addMessage } = useSessionStore()
const userStore = useUserStore()
const { user, firstName, isStudent, isVolunteer } = storeToRefs(userStore)

const unsentBotMessages = ref<BotMessage[]>([])
const sentBotMessages = ref<BotMessage[]>([])
const isFetchingIsSessionRecapEligible = ref(false)
let botInterval: ReturnType<typeof setInterval> | undefined

const canSendDms = computed(() => isVolunteer.value || isStudent.value)
const isSessionOver = computed(() => !!props.currentSession?.endedAt)
const isSessionWaitingForVolunteer = computed(
  () => !props.currentSession?.volunteer
)
const isStillMessaging = computed(() => unsentBotMessages.value.length > 0)
const isSessionStudent = computed(
  () => props.currentSession.student.id === user.value.id
)
const dmsSystemMessage = computed(() =>
  getSessionEndDMsMessage(isSessionStudent.value, props.isInRecap)
)

function isOnEndedSessionPage() {
  const route = router.currentRoute.value
  return (
    route.name === 'SessionView' &&
    route.params.sessionId === props.currentSession.id
  )
}

function showBotMessage() {
  const newMessage = unsentBotMessages.value.shift()

  if (!newMessage) {
    return clearInterval(botInterval)
  }

  sentBotMessages.value.push(newMessage)

  emit('new-bot-message')
}

/**
 * We must know if a session is eligible for session recap/history in order
 * to know what message the chatbot should send the user. Eligibility for a session
 * determines on the `time_tutored`, which is processd via an event and not immediately
 * after a session ends. We're using a small delay to account for the delay in the time_tutored
 * calculation. This should alleviate most cases of potential race conditions for the moment
 *
 * TODO: Use sockets to send a message to the client when session metrics have been calculated
 */
function launchSessionEndedChatBot() {
  isFetchingIsSessionRecapEligible.value = true
  setTimeout(async () => {
    try {
      const volunteer = props.currentSession.volunteer
      if (!volunteer) throw new TypeError('Session has no volunteer')
      const response = await NetworkService.isSessionRecapEligible(
        props.currentSession.id,
        {
          studentId: props.currentSession.student.id,
          volunteerId: volunteer.id,
        }
      )
      isFetchingIsSessionRecapEligible.value = false
      if (response.isStudentDmsEnabled && !props.isInRecap) {
        if (isOnEndedSessionPage()) {
          SessionService.postSessionRedirect(props.currentSession)
        }
        return
      }
      if (response.isEligible) {
        emit('recap-eligible')
        addMessage({
          sessionId: props.currentSession.id,
          contents: dmsSystemMessage.value,
          createdAt: new Date().toISOString(),
          user: null,
          hasHtml: true,
        })
        const event = isStudent.value
          ? EVENTS.CHAT_BOT_STUDENT_DMS_MESSAGE_SHOWN
          : EVENTS.CHAT_BOT_VOLUNTEER_DMS_MESSAGE_SHOWN
        AnalyticsService.captureEvent(event, {
          sessionId: props.currentSession.id,
        })
      } else {
        addMessage({
          sessionId: props.currentSession.id,
          contents: getSessionEndedMessage(isSessionStudent.value),
          createdAt: new Date().toISOString(),
          user: null,
          hasHtml: true,
        })
        AnalyticsService.captureEvent(
          EVENTS.CHAT_BOT_SEE_YOU_SOON_MESSAGE_SHOWN,
          {
            sessionId: props.currentSession.id,
          }
        )
      }
    } catch (error) {
      LoggerService.noticeError(error)
    } finally {
      isFetchingIsSessionRecapEligible.value = false
      showBotMessage()
    }
  }, 2000)
}

function formatLanguagesListWithEnglish(languages: string[] = []) {
  const allLanguages = ['English', ...languages]
  if (allLanguages.length === 1) return allLanguages[0]
  if (allLanguages.length === 2)
    return `${allLanguages[0]} and ${allLanguages[1]}`
  return `${allLanguages.slice(0, -1).join(', ')}, and ${allLanguages[allLanguages.length - 1]}`
}

watch(isFetchingIsSessionRecapEligible, (currentVal, prevVal) => {
  if (currentVal && !prevVal)
    // Force scroll the chat to the bottom to view what the chatbot has to stay
    emit('loading-chatbot-message')
})

const endedAt = props.currentSession?.endedAt
if (endedAt && canSendDms.value) {
  const hasAlreadySentDms = props.currentSession.messages.some(
    (message) => message.createdAt > endedAt && message.user
  )
  if (!hasAlreadySentDms) {
    launchSessionEndedChatBot()
  }
} else if (props.isDisplayingLanguagesSpoken) {
  const languages = props.languages ?? []
  const formattedLanguages = formatLanguagesListWithEnglish(languages)
  const languageSupportMessage =
    languages.length > 1
      ? "Feel free to use the language you're most comfortable with — if it helps!"
      : "We'll let you know if future tutors speak other languages!"
  unsentBotMessages.value = [
    {
      msg: `Your tutor speaks ${formattedLanguages}. ${languageSupportMessage}`,
    },
  ]
  showBotMessage()
  AnalyticsService.captureEvent(
    EVENTS.CHAT_BOT_SENT_STUDENT_VOLUNTEER_LANGUAGES,
    {
      sessionId: props.currentSession.id,
      languages,
      languageCount: languages.length,
    }
  )
} else if (isSessionWaitingForVolunteer.value && !isSessionOver.value) {
  unsentBotMessages.value = props.isExclusiveSession
    ? [
        {
          msg: `Hey ${firstName.value}! I'm the UPchieve Bot.`,
          showSafetyNotice: true,
        },
        {
          msg: "We've messaged your requested tutor to let them know you'd like to work together again! If they're available, they'll join you here soon.",
        },
        {
          msg: "If you'd rather not wait, tap “Open to all tutors” at the top to let any available tutor pick up your session.",
        },
        {
          msg: 'While you wait, tell us what you need help with or write a problem on the whiteboard.',
        },
      ]
    : [
        {
          msg: `Hey ${firstName.value}! I'm the UPchieve Bot.`,
          showSafetyNotice: true,
        },
        {
          msg: "Right now we're searching for a live coach to pair you with. This process should only take 5-10 minutes, so please hang tight!",
        },
        {
          msg: 'While you wait, tell us what you need help with or write a problem on the whiteboard.',
        },
      ]

  showBotMessage()
  botInterval = setInterval(showBotMessage, 4500)
}
</script>

<style lang="scss" scoped>
.avatar-container {
  height: 32px;
  margin-right: 0.5rem;
  margin-bottom: 4px;
  width: 32px;

  .avatar {
    border-radius: 16px;
    height: 100%;
    width: 100%;
  }
}

.chat-bot {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.waiting-cards {
  width: 100%;
  padding: 20px 20px 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;

  &__container {
    @include flex-container(row, initial, end);
  }

  &__message {
    background: #67d3ab;
    border-radius: 20px;
    color: #fff;
    font-size: 16px;
    overflow-wrap: break-word;
    padding: 10px 14px;
    position: relative;
    margin-bottom: 4px;
    max-width: 80%;
    text-align: left;

    &--dark {
      color: $c-soft-black;
    }

    p {
      margin: 0;
    }
  }
}

.typing-indicator {
  $ti-color-bg: #e6e7ed;
  background-color: $ti-color-bg;
  will-change: transform;
  width: auto;
  border-radius: 50px;
  padding: 14px;
  display: inline-block;
  position: relative;

  span {
    height: 9px;
    width: 9px;
    float: left;
    margin: 0 2px;
    background-color: #9e9ea1;
    display: block;
    border-radius: 50%;
    opacity: 0.4;

    @for $i from 1 through 3 {
      &:nth-of-type(#{$i}) {
        animation: 1s blink infinite ($i * 0.3333s);
      }
    }
  }
}

@keyframes blink {
  50% {
    opacity: 1;
  }
}
</style>
