<script lang="ts" setup>
import { useAppModalStore } from '@/stores/app/modal'
import LargeButton from '@/components/LargeButton.vue'
import { computed } from 'vue'
import { useSessionStore } from '@/stores/session'

const props = defineProps({
  variant: {
    type: String,
    default: 'tertiary',
  },
  icon: {
    type: String,
    required: false,
  },
})

const sessionStore = useSessionStore()

const modalStore = useAppModalStore()
const session = computed(() => sessionStore.session)

const reportSession = () => {
  modalStore.show({
    component: 'ReportSessionModal',
    data: {
      showTemplateButtons: false,
      currentSession: session.value,
      source: 'session',
    },
  })
}
</script>

<template>
  <large-button @click="reportSession" type="button" :variant="props.variant">
    <component v-if="props.icon" :is="props.icon" />
    Report
  </large-button>
</template>

<style lang="scss" scoped></style>
