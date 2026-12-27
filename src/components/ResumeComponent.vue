<template>
  <div>
    <header class="reveal flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between pb-12 sm:pb-16">
      <div class="space-y-4 max-w-3xl">
        <h1 class="ui-h1">Experience</h1>
        <p class="ui-lead">
          {{ PROFILE.role }} in {{ PROFILE.location }}. The full resume, also available as a PDF.
        </p>
      </div>
      <div class="flex gap-3 no-print">
        <button type="button" class="ui-btn-primary" :disabled="downloading" @click="download">
          <Icon icon="ph:download-simple-bold" class="h-4 w-4" aria-hidden="true" />
          {{ downloading ? 'Preparing…' : 'Download PDF' }}
        </button>
        <button type="button" class="ui-btn-ghost" @click="print">
          <Icon icon="ph:printer" class="h-4 w-4" aria-hidden="true" />
          Print
        </button>
      </div>
    </header>

    <p v-if="state === 'error'" class="text-app-textMuted pb-10">
      The resume could not be loaded. <button type="button" class="ui-link" @click="reload">Try again</button>
    </p>

    <div class="grid gap-12 lg:grid-cols-[16rem_1fr] lg:gap-16 border-t border-app-border pt-12">
      <!-- Side rail -->
      <aside class="space-y-10 lg:sticky lg:top-28 self-start">
        <section aria-labelledby="contact-title" class="space-y-4">
          <h2 id="contact-title" class="font-medium">Contact</h2>
          <dl class="space-y-3 text-[0.9375rem]">
            <div v-if="email">
              <dt class="text-app-textMuted text-sm">Email</dt>
              <dd><a :href="`mailto:${email}`" class="ui-link break-all">{{ email }}</a></dd>
            </div>
            <div v-if="phone">
              <dt class="text-app-textMuted text-sm">Phone</dt>
              <dd><a :href="`tel:${phone.replace(/\s/g, '')}`" class="hover:text-app-brand">{{ phone }}</a></dd>
            </div>
            <div v-if="location">
              <dt class="text-app-textMuted text-sm">Location</dt>
              <dd>{{ location }}</dd>
            </div>
            <div v-if="PROFILE.linkedin">
              <dt class="text-app-textMuted text-sm">LinkedIn</dt>
              <dd><a :href="PROFILE.linkedin" target="_blank" rel="noopener" class="ui-link">Profile</a></dd>
            </div>
          </dl>
        </section>

        <section v-if="resume.languages.length" aria-labelledby="lang-title" class="space-y-4">
          <h2 id="lang-title" class="font-medium">Languages</h2>
          <ul class="space-y-2 text-[0.9375rem]">
            <li v-for="(lang, i) in resume.languages" :key="i" class="flex justify-between gap-4">
              <span>{{ lang.name }}</span>
              <span class="text-app-textMuted">{{ lang.level }}</span>
            </li>
          </ul>
        </section>

        <section v-if="resume.certificates.length" aria-labelledby="cert-title" class="space-y-4">
          <h2 id="cert-title" class="font-medium">Certificates</h2>
          <ul class="space-y-3 text-[0.9375rem]">
            <li v-for="(c, i) in resume.certificates" :key="i">
              <p>{{ c.name }}</p>
              <p class="ui-meta">{{ c.date }}</p>
            </li>
          </ul>
        </section>
      </aside>

      <!-- Main column -->
      <div class="space-y-16 min-w-0">
        <section v-if="resume.aboutMe" aria-labelledby="summary-title" class="space-y-4">
          <h2 id="summary-title" class="ui-h2">Summary</h2>
          <FormattedText :text="resume.aboutMe" class="text-lg leading-[1.7] text-[#2B2F37] max-w-[65ch]" />
        </section>

        <section aria-labelledby="roles-title" class="space-y-2">
          <h2 id="roles-title" class="ui-h2 pb-4">Roles</h2>
          <p v-if="state === 'loading' || state === 'idle'" class="text-app-textMuted">Loading…</p>
          <article
            v-for="(exp, i) in resume.experiences"
            :key="i"
            class="grid sm:grid-cols-[10rem_1fr] gap-x-6 gap-y-1 py-6 border-t border-app-border break-inside-avoid"
          >
            <p class="ui-meta pt-0.5">{{ exp.startDate }} – {{ exp.endDate || 'Present' }}</p>
            <div class="space-y-3">
              <div>
                <h3 class="ui-h3">{{ exp.jobTitle }}</h3>
                <p class="text-app-textMuted">{{ exp.companyName }}</p>
              </div>
              <FormattedText v-if="exp.summary" :text="exp.summary" class="leading-relaxed text-[#3A3F49] max-w-[65ch]" />
            </div>
          </article>
        </section>

        <section v-if="resume.education.length" aria-labelledby="edu-title" class="space-y-2">
          <h2 id="edu-title" class="ui-h2 pb-4">Education</h2>
          <article
            v-for="(edu, i) in resume.education"
            :key="i"
            class="grid sm:grid-cols-[10rem_1fr] gap-x-6 gap-y-1 py-6 border-t border-app-border"
          >
            <p class="ui-meta pt-0.5">{{ edu.date }}</p>
            <div>
              <h3 class="ui-h3">{{ edu.degree }}</h3>
              <p class="text-app-textMuted">{{ edu.university }}</p>
            </div>
          </article>
        </section>

        <section v-if="resume.skills.length" aria-labelledby="skills-title" class="space-y-2">
          <h2 id="skills-title" class="ui-h2 pb-4">Skills</h2>
          <dl class="divide-y divide-app-border border-y border-app-border">
            <div v-for="(cat, i) in resume.skills" :key="i" class="grid sm:grid-cols-[10rem_1fr] gap-2 sm:gap-6 py-5">
              <dt class="font-medium">{{ formatCategoryName(cat.category) }}</dt>
              <dd>
                <ul class="flex flex-wrap gap-2">
                  <li v-for="(s, j) in cat.skills" :key="j" class="ui-pill">{{ s }}</li>
                </ul>
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { Icon } from '@iconify/vue'
import { PROFILE } from '@/config/profile'
import { useResume, formatCategoryName } from '@/composables/usePortfolio'
import FormattedText from './FormattedText.vue'
import { useCvDownload } from '@/composables/useCvDownload'

const { resume, state, reload } = useResume()
const { downloading, download } = useCvDownload()

const email = computed(() => resume.value.email || PROFILE.email)
const phone = computed(() =>
  [resume.value.phonePrefix, resume.value.mobileNumber].filter(Boolean).join(' ') || PROFILE.phone
)
const location = computed(() =>
  [resume.value.city, resume.value.country].filter(Boolean).join(', ') || PROFILE.location
)

const print = () => window.print()
</script>
