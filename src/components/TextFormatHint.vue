<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-app-textMuted">
        Start a line with <kbd class="rounded bg-app-muted px-1 font-mono">-</kbd> to make it a bullet point. Other lines show as paragraphs.
      </p>
      <button
        v-if="text && text.trim()"
        type="button"
        class="text-xs font-semibold text-app-text underline underline-offset-2 hover:text-app-brandHover"
        :aria-expanded="open ? 'true' : 'false'"
        @click="open = !open"
      >
        {{ open ? 'Hide preview' : 'Show preview' }}
      </button>
    </div>
    <div v-if="open && text && text.trim()" class="rounded-lg border border-dashed border-app-border bg-app-bg p-4 text-sm leading-relaxed text-[#3A3F49]">
      <FormattedText :text="text" />
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import FormattedText from './FormattedText.vue'

defineProps({ text: { type: String, default: '' } })
const open = ref(false)
</script>
