<template>
  <div>
    <header class="reveal max-w-3xl space-y-5 pb-12 sm:pb-16">
      <h1 class="ui-h1">Projects</h1>
      <p class="ui-lead">
        Systems I designed, built or led, grouped by employer. Each entry covers what the system does and the stack it runs on.
      </p>
    </header>

    <p v-if="state === 'loading' || state === 'idle'" class="text-app-textMuted py-10">Loading projects…</p>
    <div v-else-if="state === 'error'" class="py-10 space-y-3">
      <p class="text-app-textMuted">Projects could not be loaded. Check your connection and try again.</p>
      <button type="button" class="ui-btn-ghost" @click="reload">Try again</button>
    </div>
    <p v-else-if="!groups.length" class="text-app-textMuted py-10">No projects published yet.</p>

    <section
      v-for="group in groups"
      :key="group.company"
      class="ui-rail-section"
      :aria-labelledby="`co-${slug(group.company)}`"
    >
      <div class="lg:sticky lg:top-28 self-start space-y-1">
        <h2 :id="`co-${slug(group.company)}`" class="ui-h2 lg:text-[1.625rem]">{{ group.company }}</h2>
        <p class="ui-meta">{{ group.projects.length }} {{ group.projects.length === 1 ? 'project' : 'projects' }}</p>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <article
          v-for="project in group.projects"
          :key="project._id || project.title"
          class="ui-card ui-card-hover p-6 sm:p-7 flex flex-col gap-4"
        >
          <div class="space-y-1">
            <p v-if="project.range" class="ui-meta">{{ project.range }}</p>
            <h3 class="text-xl font-semibold tracking-tight">{{ project.title }}</h3>
          </div>
          <FormattedText :text="project.description" class="text-[#3A3F49] leading-relaxed" />
          <ul v-if="project.tags && project.tags.length" class="flex flex-wrap gap-2 mt-auto pt-2" aria-label="Technologies">
            <li v-for="tag in project.tags" :key="tag" class="ui-pill">{{ tag }}</li>
          </ul>
        </article>
      </div>
    </section>

    <section class="border-t border-app-border pt-16 mt-4">
      <div class="max-w-2xl space-y-5">
        <h2 class="ui-h2">Want the detail behind any of these?</h2>
        <p class="ui-lead">I'm happy to walk through the architecture, trade-offs and results in a call.</p>
        <router-link to="/contact" class="ui-btn-primary">Get in touch</router-link>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useProjects, formatRange } from '@/composables/usePortfolio'
import FormattedText from './FormattedText.vue'

const { projects, state, reload } = useProjects()

const groups = computed(() =>
  (projects.value || [])
    .filter((c) => c.projects && c.projects.length)
    .map((c) => ({
      company: c.company,
      projects: [...c.projects]
        .sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0))
        .map((p) => ({ ...p, range: formatRange(p.startDate, p.endDate) })),
    }))
)

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
</script>
