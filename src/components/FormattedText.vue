<template>
  <div class="space-y-3">
    <template v-for="(block, i) in blocks" :key="i">
      <p v-if="block.type === 'paragraph'">{{ block.text }}</p>
      <ul v-else class="space-y-1.5">
        <li v-for="(item, j) in block.items" :key="j" class="flex gap-3">
          <span class="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true"></span>
          <span>{{ item }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { parseTextBlocks, limitTextBlocks } from '@/js/textBlocks'

// Renders admin-entered text: lines starting with "-", "*" or "•" become bullet points.
const props = defineProps({
  text: { type: String, default: '' },
  // Show only the first N paragraphs/points (0 = all).
  limit: { type: Number, default: 0 },
})

const blocks = computed(() => limitTextBlocks(parseTextBlocks(props.text), props.limit))
</script>
