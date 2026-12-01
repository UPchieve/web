<template>
  <section class="card">
    <h2>
      You're committing to building a movement to change the world, one tutoring
      session at a time.
    </h2>
    <p>
      Last year, over 1000 NTHS members helped 15,000 students across the US.
    </p>
    <p>
      This quick training will help you understand how to run a successful
      chapter!
    </p>
    <p class="eyebrow">After this orientation you'll:</p>
    <ol>
      <li>Know the President's role and responsibilities</li>
      <li>Understand who's eligible to join your chapter</li>
      <li>Have access to NTHS resources</li>
      <li>Send your first recruitment message</li>
    </ol>
  </section>
</template>

<style scoped lang="scss">
.card {
  @include nths-card(24px);
}
h2 {
  @include nths-card-title;
  margin: 0 0 16px;
}
p {
  @include nths-page-subtitle;
  margin: 12px 0 0;
}
.eyebrow {
  @include nths-quiet-eyebrow;
  margin-top: 24px;
}
ol {
  padding-left: 20px;
  margin: 12px 0 0;
}
li {
  padding-left: 6px;
  margin-top: 10px;
  font-size: 14px;
}
</style>
