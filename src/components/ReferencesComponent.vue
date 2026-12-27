<template>
  <div>
    <header class="reveal max-w-3xl space-y-5 pb-12 sm:pb-16">
      <h1 class="ui-h1">References</h1>
      <p class="ui-lead">
        What managers I've worked with say about my work. Contact details for any of them are available on request.
      </p>
    </header>

    <p v-if="state === 'loading'" class="text-app-textMuted py-10">Loading references…</p>
    <div v-else-if="state === 'error'" class="py-10 space-y-3">
      <p class="text-app-textMuted">References could not be loaded. Check your connection and try again.</p>
      <button type="button" class="ui-btn-ghost" @click="fetchReferences">Try again</button>
    </div>
    <p v-else-if="!references.length" class="text-app-textMuted py-10">No references published yet.</p>

    <article
      v-for="(ref_, index) in references"
      :key="ref_._id || index"
      class="ui-rail-section"
    >
      <div class="lg:sticky lg:top-28 self-start space-y-1">
        <p class="text-lg font-semibold tracking-tight">{{ ref_.Manager }}</p>
        <p class="text-app-textMuted">{{ ref_.company }}</p>
      </div>

      <div class="space-y-8 min-w-0">
        <blockquote class="font-display text-[1.1875rem] sm:text-[1.3125rem] leading-[1.6] tracking-[-0.005em] text-[#22252C] max-w-[60ch] space-y-5">
          <p v-for="(para, i) in paragraphs(ref_.reference)" :key="i">{{ para }}</p>
        </blockquote>

        <div v-if="(ref_.keyPoints || []).length" class="space-y-3">
          <h3 class="text-sm font-medium text-app-textMuted">Highlights</h3>
          <ul class="grid gap-x-8 gap-y-3 md:grid-cols-2 max-w-[60rem]">
            <li v-for="point in ref_.keyPoints" :key="point" class="flex gap-3 leading-relaxed">
              <Icon icon="ph:check-bold" class="mt-1 h-4 w-4 shrink-0 text-app-brand" aria-hidden="true" />
              <span>{{ point }}</span>
            </li>
          </ul>
        </div>

        <ul v-if="(ref_.skills || []).length" class="flex flex-wrap gap-2" aria-label="Skills mentioned">
          <li v-for="skill in ref_.skills" :key="skill" class="ui-pill">{{ skill }}</li>
        </ul>
      </div>
    </article>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { Icon } from '@iconify/vue'
import { API_ENDPOINTS } from '@/config/api'

const references = ref([])
const state = ref('loading')

const fetchReferences = async () => {
  state.value = 'loading'
  try {
    const response = await fetch(API_ENDPOINTS.REFERENCES)
    if (!response.ok) throw new Error(`Failed to fetch references (${response.status})`)
    const data = await response.json()
    references.value = Array.isArray(data) ? data : []
    state.value = 'ready'
  } catch (error) {
    console.error(error)
    state.value = 'error'
  }
}

// Long references read better split into a few paragraphs.
const paragraphs = (text) => {
  const t = String(text || '').trim()
  if (!t) return []
  if (t.includes('\n')) return t.split(/\n+/).map((s) => s.trim()).filter(Boolean)
  const sentences = t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t]
  const out = []
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join('').trim())
  return out
}

onMounted(fetchReferences)
</script>
