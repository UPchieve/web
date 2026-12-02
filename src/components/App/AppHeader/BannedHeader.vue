<template>
  <div class="banned_header">
    <div class="banned_header-text">{{ message }}</div>
    <div class="banned_header-document">
      <a :href="linkOut" target="_blank"> Why am I seeing this?</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/user'
import { DOCS_URL } from '@/consts'

defineOptions({ name: 'banned-header' })

const { isVolunteer, isStudent } = storeToRefs(useUserStore())

const message = 'Your account is under review'

const linkOut = computed(() => {
  if (isVolunteer.value) {
    return `${DOCS_URL}/coach-community-guidelines.pdf`
  }
  if (isStudent.value) {
    return `${DOCS_URL}/Student-Community-Guidelines.pdf`
  }
  return ''
})
</script>

<style lang="scss" scoped>
.banned_header {
  @include header-child;
  @include font-category('display-small');
  color: white;

  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  text-align: center;
  background-color: $c-banned-grey;
}

.banned_header-text {
  font-weight: 600;
  margin-left: auto;
}

.banned_header-document {
  a {
    color: white;
    font-size: 16px;
  }
  margin-left: auto;
}
</style>
