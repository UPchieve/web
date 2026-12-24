<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSessionTranslationsStore } from '@/stores/session-translations'
import { useUserStore } from '@/stores/user'

const props = defineProps<{ message: { user?: string; contents: string } }>()

const userStore = useUserStore()
const translationsStore = useSessionTranslationsStore()

// Translate may only change the spacing, e.g. "2x + 3" to "2 x + 3".
const removeWhitespace = (text?: string) => text?.replace(/\s+/g, '')

const translation = computed(() => {
  if (props.message.user === userStore.user.id) return
  const found = translationsStore.findTranslation(props.message)
  const isUnchanged =
    removeWhitespace(found?.translation) ===
    removeWhitespace(props.message.contents)
  return isUnchanged ? undefined : found
})
const showOriginal = ref(false)
</script>

<template>
  <span>
    <span dir="auto">{{
      (!showOriginal && translation?.translation) || props.message.contents
    }}</span>
    <button
      v-if="translation?.translation"
      type="button"
      class="translation-toggle"
      @click="showOriginal = !showOriginal"
    >
      {{ showOriginal ? 'Hide original' : 'Show original' }}
    </button>
    <span v-else-if="translation" class="translation-note">
      Translation unavailable.
    </span>
  </span>
</template>

<style scoped lang="scss">
.translation-toggle {
  display: block;
  margin-top: 4px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.8em;
  text-decoration: underline;
  cursor: pointer;
  opacity: 0.75;
}

.translation-note {
  display: block;
  margin-top: 4px;
  font-size: 0.8em;
  font-style: italic;
  opacity: 0.75;
}
</style>
