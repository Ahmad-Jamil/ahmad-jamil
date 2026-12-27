<template>
  <section class="min-h-[55vh] flex flex-col justify-center max-w-2xl space-y-6">
    <p class="ui-meta">404</p>
    <h1 class="ui-h1">This page doesn't exist.</h1>
    <p class="ui-lead">The link may be old, or the address mistyped.</p>
    <div class="flex gap-3">
      <router-link to="/" class="ui-btn-primary">Go to the home page</router-link>
      <router-link to="/projects" class="ui-btn-ghost">See projects</router-link>
    </div>
  </section>
</template>
