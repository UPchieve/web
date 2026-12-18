<script lang="ts" setup>
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'
import stickerStar from '@/assets/nths/sticker-star.svg?url'
import pugShades from '@/assets/nths/pug-shades.svg?url'
import tutoringArt from '@/assets/nths/wait-tutoring.svg?url'
import certifiedArt from '@/assets/nths/wait-certified.svg?url'

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_PENDING_VIEWED)
})
</script>

<template>
  <div class="page">
    <div class="top">
      <div class="intro-card">
        <h1 class="heading">Thanks for applying to be an NTHS president!</h1>
        <p class="body">
          Our team is reviewing your application now. You'll hear back within 1
          week. If you're approved, we'll send you everything you need to launch
          your chapter.
        </p>
        <p class="body">
          Questions?
          <RouterLink
            class="uc-link"
            to="/contact"
            v-ph:nths="'application_pending.contact'"
            >Contact us</RouterLink
          >
        </p>
        <img class="sticker" :src="stickerStar" alt="" />
      </div>
      <img class="pug" :src="pugShades" alt="" />
    </div>

    <section class="while-you-wait" aria-labelledby="while-you-wait-heading">
      <h2 id="while-you-wait-heading" class="eyebrow">While you wait</h2>
      <div class="cards">
        <div class="card">
          <img class="card-art" :src="tutoringArt" alt="" />
          <h3 class="card-title">Keep tutoring</h3>
          <p class="card-body">
            Earn volunteer hours and help students by tutoring while you wait.
          </p>
          <RouterLink class="card-link uc-link" to="/dashboard"
            >dashboard →</RouterLink
          >
        </div>
        <div class="card">
          <img class="card-art" :src="certifiedArt" alt="" />
          <h3 class="card-title">Get certified</h3>
          <p class="card-body">
            Add more subjects so you can help more students.
          </p>
          <RouterLink class="card-link uc-link" to="/training"
            >subject certifications →</RouterLink
          >
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 920px;
  margin: 0 auto;
  padding: 32px 16px;
  text-align: left;
}
.top {
  display: flex;
  flex-direction: column;
  max-width: 679px;
  margin-top: 56px;

  @include breakpoint-above('large') {
    margin-top: 0;
  }
}
.intro-card {
  @include nths-card(20px 24px);
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sticker {
  position: absolute;
  top: -160px;
  left: 8px;
  width: 96px;
  height: 101px;
  pointer-events: none;

  @include breakpoint-above('large') {
    top: -132px;
  }
}
.pug {
  position: relative;
  z-index: 1;
  aspect-ratio: 324.454 / 306;
  order: -1;
  align-self: flex-end;
  width: 150px;
  margin: 0 8px -40px 0;

  @include breakpoint-above('large') {
    width: 190px;
    margin-bottom: -16px;
  }
}
.heading {
  @include nths-page-title;
}
.body {
  @include nths-body-text;
  margin: 0;
}
.while-you-wait {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 8px;
}
.eyebrow {
  @include nths-quiet-eyebrow;
}
.cards {
  display: grid;
  gap: 12px;
  grid-template-columns: 1fr;

  @include breakpoint-above('medium') {
    grid-template-columns: 1fr 1fr;
  }
}
.card {
  @include nths-card(18px 20px);
  display: grid;
  grid-template-columns: 64px 1fr;
  grid-template-rows: auto auto 1fr;
  column-gap: 16px;
  row-gap: 8px;
}
.card-art {
  grid-row: 1 / span 3;
  width: 64px;
  height: 64px;
}
.card-title {
  @include nths-card-title;
  margin: 0;
}
.card-body {
  @include nths-body-text;
  color: $c-secondary-grey;
  margin: 0;
}
.card-link {
  margin-top: auto;
  font-weight: 500;
}
</style>
