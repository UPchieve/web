<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import TaskCard from '@/components/TaskCard.vue'
import LargeButton from '@/components/LargeButton.vue'
import createTeamImage from '@/assets/nths/create-team.png'
import { useNthsStore } from '@/stores/nths'
import { NTHS_ROUTES } from '@/views/NTHS/nths-route-helpers'

const { approvalDeadline } = storeToRefs(useNthsStore())

const subtitle = computed(() => {
  const approved = "You're approved to start an NTHS chapter."
  return approvalDeadline.value
    ? `${approved} Your approval runs out ${approvalDeadline.value}.`
    : approved
})
</script>

<template>
  <TaskCard title="Name your chapter" :subtitle="subtitle">
    <template #icon>
      <img :src="createTeamImage" alt="" width="48" />
    </template>
    <template #content>
      <LargeButton :routeTo="NTHS_ROUTES.create">Name your chapter</LargeButton>
    </template>
  </TaskCard>
</template>
