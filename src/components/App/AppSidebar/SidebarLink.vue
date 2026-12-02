<template>
  <div>
    <a
      v-if="openNewTab"
      :href="to"
      target="_blank"
      :class="parentClass"
      @click="onClick"
      ><slot></slot>
      <p>{{ text }}</p></a
    >
    <div v-else-if="onClick" :class="parentClass" @click="onClick">
      <slot></slot>
      <p>{{ text }}</p>
    </div>
    <template v-else>
      <router-link
        :class="[parentClass, { 'SidebarLink--active': isActive }]"
        :to="to ?? ''"
        :data-testid="testId"
        tag="div"
        @click="collapse"
        @keydown.enter="navigate()"
        :tabindex="isCollapsed && mobileMode ? -1 : 0"
      >
        <slot></slot>
        <p>{{ text }}</p>
      </router-link>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'
import { useAppSidebarStore } from '@/stores/app/sidebar'

const props = defineProps<{
  to?: string
  text: string
  testId?: string
  openNewTab?: boolean
  onClick?: (event: MouseEvent) => void
  // Renders the link with a prominent (blue pill) style, for hero CTAs that still belong in the nav.
  emphasized?: boolean
}>()

const route = useRoute()
const router = useRouter()
const { isCollapsed } = storeToRefs(useAppSidebarStore())
const { mobileMode } = storeToRefs(useAppStore())
const { collapse } = useAppSidebarStore()

const parentClass = computed(() => ({
  SidebarLink: true,
  'SidebarLink--desktop': !mobileMode.value,
  'SidebarLink--emphasized': props.emphasized,
}))

const isActive = computed(
  () =>
    route.path === props.to ||
    (props.to !== undefined && route.path.startsWith(props.to))
)

function navigate() {
  collapse()
  if (props.to === undefined) return

  // necessary because router-link doesn't provide a way to set modifiers, like
  // keydown.enter, in the event prop
  router.push(props.to)
}
</script>

<style lang="scss" scoped>
.SidebarLink {
  @include flex-container(row, initial, center);
  @include font-category('display-small');

  cursor: pointer;

  p {
    color: var(--text-color);
    margin: 0;
    padding: 0;
  }

  &--active {
    p {
      color: $c-success-green;
    }
  }

  &--desktop {
    @include font-category('button');
  }

  &--emphasized {
    background-color: $c-information-blue;
    border-radius: 12px;
    padding: 0.5em 0.75em;

    p {
      color: $upchieve-white;
      font-weight: 500;
    }

    &:hover {
      background-color: darken($c-information-blue, 5%);
    }
  }
}

a {
  @include font-category('subheading');
  color: $c-soft-black;
  display: block;

  &:hover {
    text-decoration: none;
  }
}
</style>
