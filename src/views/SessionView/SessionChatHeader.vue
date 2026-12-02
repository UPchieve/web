<template>
  <div class="session-header-wrapper">
    <div :class="{ inactive: !isSessionInProgress }" class="session-header">
      <div class="avatar-info-container">
        <component
          v-if="!isSessionOver"
          :is="partnerAvatar"
          class="avatar"
          :class="!isSessionAlive && 'avatar--hidden'"
        />

        <div class="info">
          <loading-message v-if="sessionIsEnding" message="Ending session" />
          <loading-message
            v-else-if="isSessionWaitingForVolunteer"
            message="Contacting coaches"
          />
          <div v-else-if="isSessionInProgress" class="volunteer-info">
            <span class="volunteer-name">{{
              sessionPartner?.firstname ?? 'Partner'
            }}</span>
            <div class="partner-status">
              <activity-dot
                :class="{
                  'partner-status__icon--online': isPartnerOnline,
                  'partner-status__icon--offline': !isPartnerOnline,
                }"
              />
              <p class="partner-status__text">
                {{ isPartnerOnline ? 'In session' : 'Away' }}
              </p>
            </div>
          </div>
          <div class="session-ended" v-else-if="isSessionOver">
            Session ended
          </div>
          <loading-message v-else message="Loading" />
        </div>
      </div>
      <div class="session-control-buttons" v-if="mobileMode">
        <report-session-button
          :variant="'tertiary'"
          class="report-button"
          v-if="canReport"
        />
        <end-session-button
          class="end-button"
          :variant="'secondary'"
          :end-text="'End'"
        />
      </div>
    </div>
    <trouble-matching-modal
      v-if="showTroubleMatchingModal"
      :closeModal="() => (showTroubleMatchingModal = false)"
      :sessionId="session.id"
    />
    <unmatched-modal v-if="showUnmatchedModal" :sessionId="session.id" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useSessionStore } from '@/stores/session'
import { useUserStore } from '@/stores/user'
// TODO: This file needs to be refactored to remove session logic from this component
import { useAppStore } from '@/stores/app'
import StudentIcon from '@/assets/user_avatars/student-icon.svg'
import VolunteerIcon from '@/assets/user_avatars/volunteer-icon.svg'
import ChatBotIcon from '@/assets/chat-bot-icon.svg'
import LoadingMessage from '@/components/LoadingMessage.vue'
import TroubleMatchingModal from '@/views/SessionView/TroubleMatchingModal.vue'
import UnmatchedModal from '@/views/SessionView/UnmatchedModal.vue'
import sendWebNotification from '@/utils/send-web-notification'
import { socket } from '@/socket'
import sound from '@/assets/audio/alert.mp3'
import ActivityDot from '@/components/ActivityDot.vue'
import ReportSessionButton from '@/components/ReportSessionButton.vue'
import EndSessionButton from '@/components/EndSessionButton.vue'

const { mobileMode } = storeToRefs(useAppStore())
const {
  isPartnerOnline,
  session,
  sessionPartner,
  isSessionAlive,
  isSessionWaitingForVolunteer,
  sessionIsEnding,
  isSessionInProgress,
  isSessionOver,
} = storeToRefs(useSessionStore())
const { isVolunteer, isStudent } = storeToRefs(useUserStore())

const showTroubleMatchingModal = ref(false)
const showUnmatchedModal = ref(false)
let hasSeenTroubleMatchingModal = false
let isWaitingIntervalId: ReturnType<typeof setInterval> | undefined
const volunteerJoinedAudio = new Audio(sound)

const canReport = computed(() => isVolunteer.value)
const partnerAvatar = computed(() => {
  if (isSessionWaitingForVolunteer.value) return ChatBotIcon
  // show the current user their partner's avatar
  if (isVolunteer.value) return StudentIcon
  if (isStudent.value) return VolunteerIcon
  return ''
})

function isWaitingTooLong() {
  if (session.value.volunteer) {
    clearInterval(isWaitingIntervalId)
    showTroubleMatchingModal.value = false
    showUnmatchedModal.value = false
    return
  }

  const fifteenMins = 1000 * 60 * 15
  const fifteenMinsFromSessionStart =
    new Date(session.value.createdAt).getTime() + fifteenMins
  const fortyFiveMinsFromSessionStart =
    fifteenMinsFromSessionStart + fifteenMins * 2

  if (Date.now() >= fortyFiveMinsFromSessionStart) {
    // Students must end their session after 45 minutes of waiting.
    showUnmatchedModal.value = true
    clearInterval(isWaitingIntervalId)
  } else if (
    Date.now() >= fifteenMinsFromSessionStart &&
    !hasSeenTroubleMatchingModal
  ) {
    showTroubleMatchingModal.value = true
    hasSeenTroubleMatchingModal = true
  }
}

onMounted(() => {
  // Show a modal if a student has been waiting too long to get matched with a volunteer
  if (isStudent.value) {
    /**
     * There's a re-render that is triggered when fetching for the current session.
     * If the modal is shown before this re-render occurs it will not display on
     * the screen. Set a timeout to display the modal after those initial re-renders
     **/
    // TODO: Why are these modals in the SessionChatHeader?
    setTimeout(() => {
      isWaitingTooLong()
    }, 500)

    isWaitingIntervalId = setInterval(() => {
      isWaitingTooLong()
    }, 1000 * 60)
  }
})

onBeforeUnmount(() => {
  socket.emit('sessions/partner:online', false)
})

// Close possibly open modals that are triggered by a long waiting period
// and clear the isWaiting interval when a volunteer joins the session
watch(isSessionWaitingForVolunteer, async (value, prevValue) => {
  if (
    !value &&
    prevValue &&
    Object.keys(session.value).length &&
    !session.value.endedAt
  ) {
    showTroubleMatchingModal.value = false
    showUnmatchedModal.value = false
    clearInterval(isWaitingIntervalId)
    try {
      await volunteerJoinedAudio.play()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.log('Unable to play audio', error)
    }
    sendWebNotification('We found a coach!', {
      body: `Start chatting with ${sessionPartner.value?.firstname ?? 'the coach'} now.`,
    })
  }
})
</script>

<style lang="scss" scoped>
.session-header-wrapper {
  flex-grow: 1;
}
.session-header {
  position: relative;
  background-color: $c-information-blue;
  padding: 12px 12px;
  text-align: left;
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  min-height: 64px;
  border-radius: 8px 8px 0 0;
  @include breakpoint-below('medium') {
    border-radius: 0;
  }
}

h1 {
  margin: 0;
  text-align: left;
  font-size: 36px;
  line-height: 42px;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 18px;
  flex-shrink: 0;

  &--hidden {
    visibility: hidden;

    @include breakpoint-below('large') {
      display: none;
    }
  }
}

.info {
  padding-left: 12px;
  color: white;
  font-weight: 600;
  font-size: 16px;
  max-width: 600px;
  line-height: 18px;
}

.volunteer-info {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.volunteer-name {
  font-weight: 600;
  font-size: 18px;
}

.session-header.inactive {
  background-color: #7a91a8;
}

.avatar-info-container {
  display: flex;
  align-items: center;
}

.partner-status {
  @include flex-container(row, initial, center);

  &__text {
    margin-bottom: 0;
    margin-left: 0.2em;

    @include breakpoint-above('medium') {
      font-size: 12px;
    }
    @include breakpoint-above('large') {
      font-size: 16px;
    }
  }

  &__icon {
    &--online {
      background-color: $c-success-green;
    }
    &--offline {
      background-color: $c-disabled-grey;
    }
  }
}

.session-control-buttons {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 0.5px 0;
}
.report-button {
  background-color: transparent;
  color: white;
  border: none;
  &:hover {
    background-color: #fff3;
  }
}
.end-button {
  background-color: transparent;
  color: white;
  border-color: white;
  &:hover {
    border-color: white;
    background-color: #fff3;
  }
}
.session-ended {
  padding: 10px 0;
}
</style>
