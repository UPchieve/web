<template>
  <div class="DefaultHeader">
    <router-link to="/">
      <img class="DefaultHeader-logo" :src="logoUrl" alt="Home" />
    </router-link>
  </div>
</template>

<script setup lang="ts">
import logoUrl from '@/assets/logos/header-logo-teal.svg?url'

defineOptions({ name: 'default-header' })
</script>

<style lang="scss" scoped>
.DefaultHeader {
  @include header-child;
  @include flex-container(row, center, center);
  background-color: var(--bg-color);
}

.DefaultHeader-logo {
  width: 94px;
  height: 40px;
}
</style>
