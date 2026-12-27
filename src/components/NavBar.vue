<template>
  <header
    class="fixed inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-200 border-b"
    :class="scrolled || isOpen ? 'bg-app-bg/90 backdrop-blur-md border-app-border' : 'bg-transparent border-transparent'"
  >
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 ui-btn-ghost">Skip to content</a>
    <nav class="ui-container flex h-16 items-center justify-between gap-6" aria-label="Main">
      <router-link to="/" class="flex items-baseline gap-3 rounded" @click="isOpen = false">
        <span class="font-display text-xl font-medium tracking-tight text-app-text">{{ PROFILE.name }}</span>
        <span class="hidden sm:inline text-sm text-app-textMuted">{{ PROFILE.role }}</span>
      </router-link>

      <div class="hidden md:flex items-center gap-1">
        <router-link
          v-for="item in links"
          :key="item.path"
          :to="item.path"
          class="rounded-md px-3 py-2 text-[0.9375rem] transition-colors"
          :class="isActive(item.path) ? 'text-app-text font-medium' : 'text-app-textMuted hover:text-app-text'"
          :aria-current="isActive(item.path) ? 'page' : undefined"
        >
          {{ item.label }}
        </router-link>
        <button type="button" class="ui-btn-primary ml-3 px-4 py-2" :disabled="downloading" @click="onDownload">
          <Icon icon="ph:download-simple-bold" class="h-4 w-4" aria-hidden="true" />
          {{ downloading ? 'Preparing…' : 'Download CV' }}
        </button>
      </div>

      <button
        type="button"
        class="md:hidden inline-flex items-center justify-center rounded-md p-2 text-app-text hover:bg-app-muted"
        :aria-expanded="isOpen ? 'true' : 'false'"
        aria-controls="mobile-menu"
        aria-label="Toggle navigation menu"
        @click="isOpen = !isOpen"
      >
        <Icon :icon="isOpen ? 'ph:x-bold' : 'ph:list-bold'" class="h-6 w-6" aria-hidden="true" />
      </button>
    </nav>

    <transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div v-if="isOpen" id="mobile-menu" class="md:hidden border-t border-app-border bg-app-bg">
        <div class="ui-container flex flex-col py-4">
          <router-link
            v-for="item in links"
            :key="item.path"
            :to="item.path"
            class="py-3 text-lg border-b border-app-border last:border-0"
            :class="isActive(item.path) ? 'text-app-brand font-medium' : 'text-app-text'"
            @click="isOpen = false"
          >
            {{ item.label }}
          </router-link>
          <button type="button" class="ui-btn-primary mt-4" :disabled="downloading" @click="onDownload">
            <Icon icon="ph:download-simple-bold" class="h-4 w-4" aria-hidden="true" />
            {{ downloading ? 'Preparing…' : 'Download CV' }}
          </button>
        </div>
      </div>
    </transition>
  </header>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Icon } from '@iconify/vue'
import { PROFILE } from '@/config/profile'
import { useAdminAuth } from '@/composables/useAdminAuth'
import { useCvDownload } from '@/composables/useCvDownload'

const route = useRoute()
const { isAuthenticated } = useAdminAuth()
const { downloading, download } = useCvDownload()

const publicLinks = [
  { path: '/projects', label: 'Projects' },
  { path: '/resume', label: 'Experience' },
  { path: '/references', label: 'References' },
  { path: '/contact', label: 'Contact' },
]

// Admin-only pages are only linked once signed in.
const links = computed(() =>
  isAuthenticated.value ? [...publicLinks, { path: '/messages', label: 'Messages' }] : publicLinks
)

const isActive = (path) => route.path === path || route.path.startsWith(path + '/')

const isOpen = ref(false)
const scrolled = ref(false)
const onScroll = () => { scrolled.value = window.scrollY > 8 }

const onDownload = async () => {
  isOpen.value = false
  await download()
}

watch(() => route.path, () => { isOpen.value = false })
onMounted(() => { onScroll(); window.addEventListener('scroll', onScroll, { passive: true }) })
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>
