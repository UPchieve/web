<script setup lang="ts">
import LargeButton from '@/components/LargeButton.vue'

defineEmits<{ start: [] }>()
</script>

<template>
  <div class="orientation-welcome">
    <section class="welcome-card" aria-labelledby="orientation-title">
      <p class="eyebrow">Up next</p>
      <h2 id="orientation-title" tabindex="-1">
        Start your president orientation
      </h2>
      <p>
        Six short steps, about 30 minutes. You'll learn what's expected, who can
        join, and how to recruit.
      </p>
      <LargeButton
        variant="primary-blue"
        :show-arrow="false"
        data-testid="start-orientation"
        @click="$emit('start')"
        >Start orientation</LargeButton
      >
    </section>

    <div class="preview">
      <div class="column">
        <section class="skeleton-card">
          <div class="line short" />
          <div class="block" />
          <p>Your sessions and students helped will show here.</p>
        </section>
        <section class="skeleton-card">
          <div class="line short" />
          <div class="line" />
          <div class="line medium" />
          <p>Your standing and progress toward official will show here.</p>
        </section>
        <section class="skeleton-card">
          <div class="line short" />
          <div class="line" />
          <div class="line" />
          <div class="line medium" />
          <p>Everyone who joins will show here, with their hours.</p>
        </section>
      </div>
      <div class="column">
        <section class="skeleton-card">
          <div class="line short" />
          <div class="line" />
          <div class="line" />
          <p>Your most active members will show here.</p>
        </section>
        <section class="skeleton-card">
          <div class="line short" />
          <div class="line" />
          <p>Guides for recruiting and running meetings will show here.</p>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.welcome-card {
  @include nths-card(24px);
}
.eyebrow {
  margin: 0 0 10px;
  color: #d55b59;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
h2 {
  @include nths-card-title;
  margin: 0;
}
.welcome-card > p:not(.eyebrow) {
  @include nths-page-subtitle;
  margin: 12px 0;
}
.preview {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 24px;
  margin-top: 20px;
}
.column {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.skeleton-card {
  @include nths-card(20px);
  background: rgba(255, 255, 255, 0.62);
  border-color: transparent;
}
.line,
.block {
  height: 9px;
  margin-bottom: 7px;
  border-radius: 2px;
  background: #d6e2ef;
}
.short {
  width: 40%;
}
.medium {
  width: 70%;
}
.block {
  height: 34px;
}
.skeleton-card p {
  margin: 14px 0 0;
  color: #818d9c;
  font-size: 11px;
}
@media (max-width: 1199px) {
  .preview {
    grid-template-columns: 1fr;
  }
}
</style>
