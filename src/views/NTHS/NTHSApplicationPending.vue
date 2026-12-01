<script lang="ts" setup>
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import AnalyticsService from '@/services/AnalyticsService'
import { EVENTS } from '@/consts'

onMounted(() => {
  AnalyticsService.captureEvent(EVENTS.NTHS_APPLICATION_PENDING_VIEWED)
})
</script>

<template>
  <div class="page">
    <h1 class="heading">Thanks for applying to be an NTHS president!</h1>

    <p class="body">
      Our team is reviewing your application now. You'll hear back within 1
      week. If you're approved, we'll send you everything you need to launch
      your chapter.
    </p>

    <p class="body">
      Questions? Email
      <a href="mailto:nths@upchieve.org">nths@upchieve.org</a>
    </p>

    <section class="while-you-wait" aria-labelledby="while-you-wait-heading">
      <h2 id="while-you-wait-heading" class="eyebrow">While you wait</h2>
      <div class="cards">
        <div class="card">
          <h3 class="card-title">Keep tutoring</h3>
          <p class="card-body">
            Earn volunteer hours and help students by tutoring while you wait.
          </p>
          <RouterLink class="card-link" to="/dashboard">dashboard →</RouterLink>
        </div>
        <div class="card">
          <h3 class="card-title">Get certified</h3>
          <p class="card-body">Add a subject so you can help more students.</p>
          <RouterLink class="card-link" to="/training"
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
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  color: $c-soft-black;
  font-weight: 500;
}
</style>
