<template>
  <footer class="border-t border-app-border">
    <div class="ui-container pt-12 pb-14 grid gap-8 sm:grid-cols-[1fr_auto] items-end">
      <div class="space-y-2">
        <p class="font-display text-2xl tracking-tight">{{ PROFILE.name }}</p>
        <p class="text-app-textMuted">{{ PROFILE.role }}, {{ PROFILE.location }}</p>
      </div>
      <ul class="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem]">
        <li><a :href="`mailto:${PROFILE.email}`" class="ui-link">{{ PROFILE.email }}</a></li>
        <li v-if="PROFILE.linkedin"><a :href="PROFILE.linkedin" class="ui-link" rel="noopener" target="_blank">LinkedIn</a></li>
        <li v-if="PROFILE.github"><a :href="PROFILE.github" class="ui-link" rel="noopener" target="_blank">GitHub</a></li>
      </ul>
    </div>
  </footer>
</template>

<script setup>
import { PROFILE } from '@/config/profile'
</script>
