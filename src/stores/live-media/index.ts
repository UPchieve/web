import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useFeatureFlagsStore } from '@/stores/feature-flags'
import { useSessionAudioStore } from '@/stores/live-media/session-audio'
import { useSessionStore } from '@/stores/session'

export type ScreenShareActor = {
  send(event: { type: string }): void
}

export type ModerationInfraction = {
  source?: string
  infraction?: string[]
  stopStreamImmediatelyReasons?: string[]
  isBanned?: boolean
  occurredAt?: Date
}

type PartnerAckLiveMediaBan = 'banned' | 'not_banned'

export const useLiveMediaStore = defineStore('live-media', () => {
  const isPartnerJustBannedFromLiveMedia = ref(false)
  // xstate actor: a third-party instance that must not be made reactive
  const screenShareActor = shallowRef<ScreenShareActor | null>(null)
  const moderationInfraction = ref<ModerationInfraction | null>(null)
  const potentialPartnerInfraction = ref<unknown>(null)
  const partnerAckLiveMediaBan = ref<PartnerAckLiveMediaBan | null>(null)

  const isBannedFromLiveMedia = computed(() => {
    const banType = useUserStore().banType
    return Boolean(banType && banType === 'live_media')
  })

  const isPartnerBannedFromLiveMedia = computed(() => {
    if (isPartnerJustBannedFromLiveMedia.value) return true
    const session = useSessionStore().session
    const key =
      useUserStore().userType === 'student'
        ? 'volunteerBannedFromLiveMedia'
        : 'studentBannedFromLiveMedia'
    return session && session[key]
  })

  const moderationInfractionSource = computed((): string => {
    let source
    switch (moderationInfraction.value?.source) {
      case 'whiteboard_text_node':
        source = 'whiteboard text content'
        break
      case 'audio_transcription':
        source = 'microphone use'
        break
      case 'screenshare':
        source = 'screenshare use'
        break
      case 'image_upload':
        source = 'image use'
        break
      //used for a session partner's moderation toast message
      case 'session_partner_student_image_upload':
        source = "student's image upload"
        break
      case 'session_partner_coach_image_upload':
        source = "coach's image upload"
        break
      default:
        source = 'screenshare or microphone use'
        break
    }
    return source
  })

  // Chime shares a screen through getDisplayMedia, which Android browsers and iOS Safari before 27 lack.
  const screenshareAllowed = computed(
    () =>
      !useFeatureFlagsStore().blockScreenshare &&
      typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  )

  function setScreenShareActor(actor: ScreenShareActor | null) {
    screenShareActor.value = actor
  }

  function setModerationInfraction(infraction: ModerationInfraction | null) {
    moderationInfraction.value = infraction
  }

  function setPotentialPartnerInfraction(infraction: unknown) {
    potentialPartnerInfraction.value = infraction
  }

  function setPartnerAckLiveMediaBan(banType: PartnerAckLiveMediaBan | null) {
    partnerAckLiveMediaBan.value = banType
  }

  function reset(data?: { dontDeleteScreenShareActor?: boolean }) {
    if (!data?.dontDeleteScreenShareActor) {
      screenShareActor.value = null
    }
    isPartnerJustBannedFromLiveMedia.value = false
    moderationInfraction.value = null
    potentialPartnerInfraction.value = null
    useSessionAudioStore().resetSessionAudio()
  }

  async function bannedFromLiveMedia() {
    useUserStore().addToUser({ banType: 'live_media' })
    screenShareActor.value?.send({ type: 'ban_user_from_live_media' })
  }

  function partnerBannedFromLiveMedia() {
    isPartnerJustBannedFromLiveMedia.value = true
  }

  function handleModerationInfraction(data: ModerationInfraction) {
    moderationInfraction.value = data
    if (data.stopStreamImmediatelyReasons?.length) {
      screenShareActor.value?.send({ type: 'stop_stream' })
    }
  }

  function handlePotentialPartnerInfraction(data: unknown) {
    potentialPartnerInfraction.value = data
  }

  async function handlePartnerAckLiveMediaBan(data: { isBanned: boolean }) {
    if (!data.isBanned) {
      useUserStore().addToUser({ banType: null })
      reset({ dontDeleteScreenShareActor: true })
      partnerAckLiveMediaBan.value = 'not_banned'
      screenShareActor.value?.send({ type: 'not_banned' })
    } else {
      partnerAckLiveMediaBan.value = 'banned'
    }
  }

  return {
    isPartnerJustBannedFromLiveMedia,
    screenShareActor,
    moderationInfraction,
    potentialPartnerInfraction,
    partnerAckLiveMediaBan,
    isBannedFromLiveMedia,
    isPartnerBannedFromLiveMedia,
    moderationInfractionSource,
    screenshareAllowed,
    setScreenShareActor,
    setModerationInfraction,
    setPotentialPartnerInfraction,
    setPartnerAckLiveMediaBan,
    reset,
    bannedFromLiveMedia,
    partnerBannedFromLiveMedia,
    handleModerationInfraction,
    handlePotentialPartnerInfraction,
    handlePartnerAckLiveMediaBan,
  }
})
