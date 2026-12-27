<template>
  <div>
    <!-- Hero -->
    <section class="grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-16 items-end pb-16 sm:pb-20">
      <div class="reveal space-y-8">
        <p class="flex items-center gap-2.5 text-[0.9375rem] text-app-textMuted">
          <span class="relative flex h-2.5 w-2.5" aria-hidden="true">
            <span class="absolute inline-flex h-full w-full rounded-full bg-app-brand/40 motion-safe:animate-ping"></span>
            <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-app-brand"></span>
          </span>
          {{ PROFILE.availability }}
        </p>

        <h1 class="font-display font-medium tracking-[-0.035em] leading-[0.92] text-[3.5rem] sm:text-[5.5rem] lg:text-[7rem]">
          {{ PROFILE.name }}
        </h1>

        <div class="space-y-4 max-w-[38rem]">
          <p class="text-xl sm:text-2xl font-medium tracking-tight">
            {{ PROFILE.role }} with {{ years }} years building production software.
          </p>
          <p class="ui-lead">{{ PROFILE.pitch }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <button type="button" class="ui-btn-primary" :disabled="downloading" @click="download">
            <Icon icon="ph:download-simple-bold" class="h-4 w-4" aria-hidden="true" />
            {{ downloading ? 'Preparing CV…' : 'Download CV' }}
          </button>
          <a :href="`mailto:${PROFILE.email}`" class="ui-btn-ghost">
            <Icon icon="ph:envelope-simple" class="h-4 w-4" aria-hidden="true" />
            Email me
          </a>
          <a v-if="PROFILE.linkedin" :href="PROFILE.linkedin" target="_blank" rel="noopener" class="ui-btn-ghost px-3" aria-label="LinkedIn profile">
            <Icon icon="ph:linkedin-logo" class="h-5 w-5" aria-hidden="true" />
          </a>
          <a v-if="PROFILE.github" :href="PROFILE.github" target="_blank" rel="noopener" class="ui-btn-ghost px-3" aria-label="GitHub profile">
            <Icon icon="ph:github-logo" class="h-5 w-5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <figure class="reveal hidden sm:block">
        <img
          :src="profileImage"
          :alt="`Portrait of ${PROFILE.name}`"
          width="320"
          height="400"
          class="aspect-[4/5] w-full max-w-[20rem] object-cover rounded-xl grayscale-[15%]"
        />
      </figure>
    </section>

    <!-- Highlights: measurable results -->
    <section v-if="highlights.length" class="ui-rail-section" aria-labelledby="impact-title">
      <h2 id="impact-title" class="ui-rail-title">Impact</h2>
      <ul class="grid gap-px bg-app-border border border-app-border rounded-xl overflow-hidden sm:grid-cols-3">
        <li v-for="(h, i) in highlights" :key="i" class="bg-app-surface p-6 space-y-2">
          <p v-if="h.value" class="font-display text-4xl tracking-tight">{{ h.value }}</p>
          <p :class="h.value ? 'text-app-textMuted' : 'ui-todo text-sm'">{{ h.label }}</p>
        </li>
      </ul>
    </section>

    <!-- Experience timeline -->
    <section class="ui-rail-section" aria-labelledby="experience-title">
      <div class="space-y-3">
        <h2 id="experience-title" class="ui-rail-title">Experience</h2>
      </div>

      <div>
        <div v-if="timeline.rows.length" class="space-y-0">
          <!-- Year axis -->
          <div class="hidden sm:grid grid-cols-[9rem_1fr] gap-6 pb-3">
            <span></span>
            <div class="relative h-5 text-xs text-app-textMuted tabular-nums">
              <span
                v-for="t in timeline.ticks"
                :key="t.year"
                class="absolute -translate-x-1/2"
                :style="{ left: t.left + '%' }"
              >{{ t.year }}</span>
            </div>
          </div>

          <article
            v-for="(row, i) in timeline.rows"
            :key="i"
            class="grid sm:grid-cols-[9rem_1fr] gap-x-6 gap-y-2 py-6 border-t border-app-border"
          >
            <p class="ui-meta pt-0.5">{{ row.range }}</p>
            <div class="space-y-3">
              <!-- Span of this role on the career axis -->
              <div class="relative h-1.5 rounded-full bg-app-muted overflow-hidden" aria-hidden="true">
                <div
                  class="absolute inset-y-0 rounded-full bg-app-brand origin-left motion-safe:animate-[grow_0.9s_cubic-bezier(0.2,0.7,0.2,1)_both]"
                  :style="{ left: row.left + '%', width: row.width + '%', animationDelay: 0.2 + i * 0.08 + 's' }"
                ></div>
              </div>
              <div>
                <h3 class="ui-h3">{{ row.title }}</h3>
                <p class="text-app-textMuted">{{ row.company }}<span v-if="row.duration"> &nbsp;/&nbsp; {{ row.duration }}</span></p>
              </div>
              <FormattedText v-if="row.summary" :text="row.summary" :limit="3" class="text-[#3A3F49] leading-relaxed max-w-[65ch]" />
            </div>
          </article>
        </div>

        <p v-else-if="resumeState === 'loading' || resumeState === 'idle'" class="text-app-textMuted">Loading experience…</p>
        <p v-else class="text-app-textMuted">
          Experience could not be loaded. <router-link to="/resume" class="ui-link">Open the full resume</router-link>.
        </p>

        <router-link to="/resume" class="ui-link inline-block mt-6">Full resume and skills</router-link>
      </div>
    </section>

    <!-- Selected work -->
    <section class="ui-rail-section" aria-labelledby="work-title">
      <h2 id="work-title" class="ui-rail-title">Selected work</h2>
      <div>
        <div v-if="featured.length" class="grid gap-4 md:grid-cols-2">
          <article
            v-for="p in featured"
            :key="p.key"
            class="ui-card ui-card-hover p-6 sm:p-7 flex flex-col gap-4"
          >
            <div class="space-y-1">
              <p class="text-sm text-app-textMuted">{{ p.company }}<span v-if="p.range"> &nbsp;/&nbsp; {{ p.range }}</span></p>
              <h3 class="text-xl font-semibold tracking-tight">{{ p.title }}</h3>
            </div>
            <FormattedText :text="p.description" :limit="3" class="text-[#3A3F49] leading-relaxed" />
            <ul v-if="p.tags.length" class="flex flex-wrap gap-2 mt-auto pt-2">
              <li v-for="tag in p.tags" :key="tag" class="ui-pill">{{ tag }}</li>
            </ul>
          </article>
        </div>
        <p v-else-if="projectsState === 'error'" class="text-app-textMuted">Projects could not be loaded right now.</p>
        <p v-else class="text-app-textMuted">Loading projects…</p>

        <router-link to="/projects" class="ui-link inline-block mt-6">All projects</router-link>
      </div>
    </section>

    <!-- Skills -->
    <section class="ui-rail-section" aria-labelledby="skills-title">
      <h2 id="skills-title" class="ui-rail-title">Skills</h2>
      <dl class="divide-y divide-app-border border-y border-app-border">
        <div v-for="group in skillGroups" :key="group.name" class="grid sm:grid-cols-[12rem_1fr] gap-2 sm:gap-6 py-5">
          <dt class="font-medium">{{ group.name }}</dt>
          <dd>
            <ul class="flex flex-wrap gap-2">
              <li v-for="s in group.items" :key="s" class="ui-pill">{{ s }}</li>
            </ul>
          </dd>
        </div>
      </dl>
    </section>

    <!-- Education -->
    <section class="ui-rail-section" aria-labelledby="education-title">
      <h2 id="education-title" class="ui-rail-title">Education</h2>
      <div class="grid sm:grid-cols-[9rem_1fr] gap-x-6 gap-y-1">
        <p class="ui-meta pt-0.5">{{ education.years }}</p>
        <div>
          <h3 class="ui-h3">{{ education.degree }}</h3>
          <p class="text-app-textMuted">{{ education.school }}</p>
        </div>
      </div>
    </section>

    <!-- Contact -->
    <section class="border-t border-app-border pt-16 sm:pt-20">
      <div class="max-w-3xl space-y-6">
        <h2 class="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] leading-[1.05]">
          Hiring for an engineering role? I'd like to hear about it.
        </h2>
        <p class="ui-lead">I usually reply within two working days.</p>
        <div class="flex flex-wrap gap-3">
          <a :href="`mailto:${PROFILE.email}`" class="ui-btn-primary">Email {{ PROFILE.email }}</a>
          <router-link to="/contact" class="ui-btn-ghost">Send a message</router-link>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { Icon } from '@iconify/vue'
import { PROFILE, yearsOfExperience } from '@/config/profile'
import {
  useResume,
  useProjects,
  parseLooseDate,
  formatRange,
  formatCategoryName,
} from '@/composables/usePortfolio'
import { useCvDownload } from '@/composables/useCvDownload'
import FormattedText from './FormattedText.vue'

const profileImage = require('@/assets/images/personal/ahmad.jpeg')
const years = yearsOfExperience()
const { downloading, download } = useCvDownload()
const { resume, state: resumeState } = useResume()
const { projects, state: projectsState } = useProjects()

// The Impact section is hidden for now. It appears again once a highlight in
// src/config/profile.js has a value.
const highlights = computed(() => PROFILE.highlights.filter((h) => h.value))

/* Experience on a shared time axis */
const timeline = computed(() => {
  const now = new Date()
  const parsed = (resume.value.experiences || [])
    .map((e) => {
      const start = parseLooseDate(e.startDate, now)
      const end = parseLooseDate(e.endDate, now) || (e.endDate ? null : now)
      return { e, start, end }
    })
    .sort((a, b) => (b.start || 0) - (a.start || 0))

  const valid = parsed.filter((p) => p.start && p.end)
  const min = valid.length ? new Date(Math.min(...valid.map((p) => p.start))).getFullYear() : now.getFullYear()
  const axisStart = new Date(min, 0, 1)
  const span = Math.max(now - axisStart, 1)
  const pct = (d) => Math.min(100, Math.max(0, ((d - axisStart) / span) * 100))

  const rows = parsed.map(({ e, start, end }) => {
    const ok = start && end
    const left = ok ? pct(start) : 0
    return {
      title: e.jobTitle,
      company: e.companyName,
      // The home page shows the first three points; the resume page has the rest.
      summary: e.summary || '',
      range: [e.startDate, e.endDate || 'Present'].filter(Boolean).join(' – '),
      duration: ok ? duration(start, end) : '',
      left,
      width: ok ? Math.max(pct(end) - left, 1.5) : 0,
    }
  })

  const ticks = []
  for (let y = min; y <= now.getFullYear(); y++) {
    const left = pct(new Date(y, 0, 1))
    if (left <= 96) ticks.push({ year: y, left })
  }
  return { rows, ticks }
})

function duration(start, end) {
  const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1
  const y = Math.floor(months / 12)
  const m = months % 12
  return [y && `${y} yr${y > 1 ? 's' : ''}`, m && `${m} mo`].filter(Boolean).join(' ')
}

/* Featured projects: most recent first, across companies */
const featured = computed(() =>
  (projects.value || [])
    .flatMap((c) =>
      (c.projects || []).map((p) => ({
        key: `${c.company}-${p._id || p.title}`,
        company: c.company,
        title: p.title,
        description: p.description,
        tags: p.tags || [],
        range: formatRange(p.startDate, p.endDate),
        sort: p.startDate ? new Date(p.startDate).getTime() : 0,
      }))
    )
    .sort((a, b) => b.sort - a.sort)
    .slice(0, 4)
)

/* Skills: from the resume when present, otherwise the core stack */
const FALLBACK_SKILLS = [
  { name: 'Languages', items: ['PHP', 'Go', 'Python', 'JavaScript'] },
  { name: 'Frameworks', items: ['Laravel', 'CodeIgniter', 'Vue.js', 'React'] },
  { name: 'Infrastructure', items: ['GCP', 'Kubernetes', 'Docker', 'Tilt', 'BigQuery', 'MySQL'] },
  { name: 'Practices', items: ['API design', 'Software architecture', 'Code review', 'Mentoring'] },
]
const skillGroups = computed(() => {
  const fromResume = (resume.value.skills || []).map((c) => ({ name: formatCategoryName(c.category), items: c.skills }))
  return fromResume.length ? fromResume : FALLBACK_SKILLS
})

const education = computed(() => {
  const e = (resume.value.education || [])[0]
  return e ? { degree: e.degree, school: e.university, years: e.date } : PROFILE.education
})
</script>

<style>
@keyframes grow {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}
</style>
