<template>
  <div class="background-info">
    <div
      v-for="bgItem in backgroundInfoItems"
      :key="bgItem.name"
      class="background-item"
    >
      <div class="background-item__name">{{ bgItem.name }}</div>
      <div class="background-item__value">
        <span v-if="!bgItem.isLink">{{ bgItem.value }}</span>
        <a v-else :href="bgItem.value" target="_blank">{{ bgItem.value }}</a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { isEmpty } from 'lodash-es'
import type { UserAdminBackgroundPublic } from '@/types/users'

type BackgroundItem = { name: string; value: string }

const BACKGROUND_KEYS = [
  'occupation',
  'experience',
  'country',
  'state',
  'city',
  'company',
  'college',
  'languages',
  'linkedInUrl',
] as const

const props = defineProps<{
  user: UserAdminBackgroundPublic
}>()

const backgroundInfoItems = computed(() =>
  BACKGROUND_KEYS.flatMap((bgKey): BackgroundItem[] => {
    const bgValue = props.user[bgKey]
    if (!bgValue || isEmpty(bgValue)) return []
    if (Array.isArray(bgValue))
      return [{ name: bgKey, value: bgValue.join(', ') }]
    if (typeof bgValue === 'object')
      return Object.entries(bgValue).map(([subKey, value]) => ({
        name: `${subKey} ${bgKey}`,
        value: String(value),
      }))
    if (typeof bgValue === 'string') return [{ name: bgKey, value: bgValue }]
    return []
  }).map((item) => ({ ...item, isLink: item.value.indexOf('http') !== -1 }))
)
</script>

<style lang="scss" scoped>
.background-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  font-size: 14px;
  padding: 5px 10px;
  margin: 5px 0;
  border-left: solid #ececec 5px;
}

.background-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;

  &:not(:last-of-type) {
    margin-bottom: 10px;
  }

  &__name {
    font-weight: 600;
  }
}
</style>
