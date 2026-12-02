<template>
  <div class="RejoinSessionModal">
    <h1 class="RejoinSessionModal-title">Chat in session</h1>
    <h2 class="RejoinSessionModal-subtitle">
      End your current chat to start a new chat. What would you like to do with
      your current chat?
    </h2>

    <div class="RejoinSessionModal-buttons">
      <large-button primary @click="rejoin">Return to chat</large-button>
      <large-button secondary @click="end">End chat</large-button>
    </div>
  </div>
</template>

<script>
import { mapActions, mapState } from 'pinia'
import { useUserStore } from '@/stores/user'
import { useAppModalStore } from '@/stores/app/modal'
import { useAppStore } from '@/stores/app'
import { useSessionStore } from '@/stores/session'
import * as sessionUtils from '@/utils/session'
import SessionService from '@/services/SessionService'
import LargeButton from '@/components/LargeButton.vue'

export default {
  components: { LargeButton },
  computed: {
    ...mapState(useAppStore, ['mobileMode']),
    ...mapState(useSessionStore, ['sessionPath', 'roleInCurrentSession']),
    ...mapState(useUserStore, ['userType']),
  },
  watch: {
    // Hide modal if mobileMode becomes false
    mobileMode(value) {
      if (!value) this.hideAppModal()
    },
  },
  methods: {
    ...mapActions(useAppModalStore, { hideAppModal: 'hide' }),
    rejoin() {
      sessionUtils.rejoinSession(
        this,
        this.sessionPath,
        this.userType,
        this.roleInCurrentSession
      )
    },
    async end() {
      await SessionService.endAndExitSession()
    },
  },
}
</script>

<style lang="scss" scoped>
h1,
h2,
p {
  margin: 0;
  padding: 0;
}

.RejoinSessionModal {
  @include flex-container(column);
  @include child-spacing(top, 16px);
}

.RejoinSessionModal-title {
  @include font-category('display-small');
}

.RejoinSessionModal-subtitle {
  @include font-category('body');
  color: $c-secondary-grey;
}

.RejoinSessionModal-buttons {
  @include flex-container(column);
  @include child-spacing(top, 16px);
  margin-top: 40px;
}
</style>
