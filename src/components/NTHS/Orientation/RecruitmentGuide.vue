<script setup lang="ts">
import { ref } from 'vue'
import { NTHS_RECRUITMENT_TEMPLATES_URL } from '@/services/NTHSGroupService'

const name = defineModel<string>('name', { required: true })
const reason = defineModel<string>('reason', { required: true })
const showTranscript = ref(false)
</script>

<template>
  <div class="recruitment-guide">
    <section class="card">
      <p class="eyebrow">Jun's story</p>
      <h2>Jun recruited 33 people. Here's how.</h2>
      <iframe
        class="video"
        src="https://player.vimeo.com/video/1251736625"
        title="NTHS recruitment: Jun's story"
        allow="autoplay; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
      <button
        class="transcript-toggle"
        type="button"
        :aria-expanded="showTranscript"
        aria-controls="recruitment-transcript"
        @click="showTranscript = !showTranscript"
      >
        <span>Read the transcript instead</span>
        <span
          class="transcript-arrow"
          :class="{ expanded: showTranscript }"
          aria-hidden="true"
          >⌄</span
        >
      </button>
      <div
        v-show="showTranscript"
        id="recruitment-transcript"
        class="transcript"
      >
        <p>
          I'm Jun. Last year I recruited 33 people into my chapter, and I want
          to tell you how, because it wasn't one big push.
        </p>
        <p>
          First I got three people I trusted and made them Head Coaches. That
          gave me help before I needed it. Then I used everything at once,
          texting, Instagram, and a Google Form, instead of picking one channel
          and hoping.
        </p>
        <p>
          The ask mattered more than anything. I stopped saying "want to join my
          club" and started saying "one hour every two weeks, and you get
          service hours for it." Small and specific.
        </p>
        <p>
          Then I followed up about onboarding with actual deadlines, because
          people forget. And I kept people motivated with the dashboard charts,
          their service hours, and their certificates.
        </p>
        <p>
          The part I didn't expect: almost everyone says "yeah that sounds cool"
          and then does nothing. That's not a no. That's just how it goes. The
          people who actually joined my chapter are the ones I messaged twice.
        </p>
      </div>
    </section>
    <section class="card">
      <p class="eyebrow">What Jun did</p>
      <h2>4 recruitment moves that work</h2>
      <ol class="moves">
        <li>
          <strong>Make recruitment everyone's job:</strong> ask members to
          invite their friends
        </li>
        <li>
          <strong>Try lots of ways to connect:</strong> text, email, in-person
        </li>
        <li>
          <strong>Follow up with recruits:</strong> give deadlines and reach out
          multiple times.
        </li>
        <li>
          <strong>Lead with what motivates:</strong> certificates, volunteer
          hours, college apps
        </li>
      </ol>
      <blockquote>
        The part I didn’t expect: almost everyone says “yeah that sounds cool”
        and then does nothing. That’s not a no. That’s just how it goes. The
        people who actually joined my chapter are the ones I messaged
        twice.<cite>Jun</cite>
      </blockquote>
    </section>
    <section class="card">
      <p class="eyebrow">Motivating others</p>
      <h2>Give them a reason to say yes</h2>
      <p>
        The best way to get someone to join is by telling them how NTHS can help
        them reach their goals. Volunteer hours, certifications, and standing
        out on college apps are all great motivators for your friends!
      </p>
      <div class="example less">
        <strong>Less likely to work</strong>
        <p>“Hey, want to join my club?”</p>
      </div>
      <div class="example more">
        <strong>More likely to work</strong>
        <p>
          “Hi Maya, I'm starting a National Tutoring Honor Society chapter.
          You're great at explaining biology, and you'd earn certifications that
          look great on college apps. Want to join?”
        </p>
      </div>
      <div class="builder">
        <h3>Try writing yours</h3>
        <div class="fields">
          <label
            >Who are you asking?<input
              v-model="name"
              type="text"
              autocomplete="off"
              placeholder="A friend's name"
          /></label>
          <label
            >Why would they want to join?<input
              v-model="reason"
              type="text"
              autocomplete="off"
              placeholder="you'd earn volunteer hours for your college apps"
          /></label>
        </div>
        <p class="message" aria-live="polite">
          “Hey {{ name.trim() || 'Priya' }}, I'm starting a National Tutoring
          Honor Society chapter. I think you'd like it because
          {{
            reason.trim() || "you'd earn volunteer hours for your college apps"
          }}. Want to join?”
        </p>
      </div>
      <a
        :href="NTHS_RECRUITMENT_TEMPLATES_URL"
        target="_blank"
        rel="noopener noreferrer"
        >Get message templates on nationaltutor.org
        <span aria-hidden="true">↗</span
        ><span class="visually-hidden"> (opens in a new tab)</span></a
      >
    </section>
  </div>
</template>

<style scoped lang="scss">
.recruitment-guide {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.card {
  @include nths-card(20px);
}
.eyebrow {
  @include nths-quiet-eyebrow;
  font-size: 11px;
}
h2 {
  @include nths-card-title;
  margin: 8px 0 0;
}
h3 {
  font-size: 14px;
  margin: 0;
}
p {
  @include nths-page-subtitle;
  margin: 12px 0 0;
}
.video {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  margin-top: 16px;
  border: 0;
  border-radius: 6px;
}
.transcript-toggle {
  padding: 0;
  margin-top: 16px;
  border: 0;
  color: $c-nths-navy;
  background: transparent;
  cursor: pointer;
}
.transcript-arrow {
  display: inline-block;
  margin-left: 4px;
}
.transcript-arrow.expanded {
  transform: rotate(180deg);
}
.transcript {
  padding: 12px;
  background: $c-nths-sky;
}
.transcript p + p {
  margin-top: 12px;
}
.moves {
  margin: 16px 0 0;
  padding-left: 20px;
}
.moves li {
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.5;
}
blockquote {
  margin: 24px 0 0;
  font-family: Georgia, serif;
  font-size: 19px;
  line-height: 1.45;
}
blockquote::before {
  content: '“';
  display: block;
  color: $c-nths-navy;
  font-size: 36px;
  line-height: 1;
}
cite {
  display: block;
  margin-top: 12px;
  font-family: inherit;
  font-size: 11px;
  font-style: normal;
  text-transform: uppercase;
}
.example {
  padding: 12px;
  margin-top: 16px;
  border-radius: 6px;
}
.example strong {
  font-size: 11px;
}
.example p {
  margin-top: 4px;
}
.less {
  background: $c-nths-sky;
}
.more,
.message {
  background: #eff8f5;
}
.builder {
  margin: 18px 0;
  padding: 16px;
  border: 1px solid $c-border-grey;
  border-radius: 6px;
}
.fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 14px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}
input {
  width: 100%;
  min-width: 0;
  margin-top: auto;
  box-sizing: border-box;
  padding: 10px;
  border: 1px solid $c-border-grey;
  border-radius: 4px;
  font: inherit;
  font-weight: 400;
}
.message {
  padding: 12px;
  border-radius: 4px;
}
a {
  font-size: 13px;
}
@media (max-width: 767px) {
  .fields {
    grid-template-columns: 1fr;
  }
}
</style>
