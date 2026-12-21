<template>
  <div class="resources-help">
    <section class="card">
      <p class="eyebrow">Where to find things</p>
      <h2>Resources and help</h2>
      <div class="resource">
        <strong>NTHS resources tab</strong>
        <p>Recruiting materials, logos, meeting guides and hour trackers.</p>
      </div>
      <div class="resource contact">
        <strong>
          <RouterLink class="uc-link" to="/contact"
            >Stuck? Reach out to our team</RouterLink
          >
        </strong>
      </div>
    </section>
    <section class="card">
      <p class="eyebrow">FAQ</p>
      <h2>Questions other presidents asked</h2>
      <a
        class="resource resource-link"
        href="https://help.upchieve.org/en/articles/97-nths-members-faq"
        target="_blank"
        rel="noopener noreferrer"
      >
        <strong
          >Read the NTHS help article <span aria-hidden="true">↗</span></strong
        >
        <p>Answers to the questions presidents ask most, in our help center.</p>
        <span class="visually-hidden">(opens in a new tab)</span>
      </a>
    </section>
  </div>
</template>

<style scoped lang="scss">
.resources-help {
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
  margin: 8px 0 16px;
}
.resource {
  padding: 16px;
  border-radius: 6px;
  background: $c-nths-sky;
}
.resource-link {
  display: block;
  color: inherit;
  text-decoration: none;
}
.resource-link:hover {
  text-decoration: underline;
}
.resource-link:focus-visible {
  outline: 2px solid $c-information-blue;
  outline-offset: 2px;
}
.resource + .resource {
  margin-top: 12px;
}
.resource strong {
  font-size: 14px;
  font-weight: 600;
}
.resource p {
  @include nths-page-subtitle;
  margin-top: 8px;
}
.contact {
  background: $c-background-grey;
}
</style>
