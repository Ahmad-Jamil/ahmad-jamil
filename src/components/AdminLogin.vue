<template>
  <div class="flex justify-center items-center min-h-[70vh]">
    <div class="w-full max-w-md ui-card p-8 sm:p-10 relative overflow-hidden">
      <div class="absolute top-0 left-0 w-full h-1 bg-app-brand/60"></div>

      <div class="text-center mb-10 space-y-4">
        <div class="inline-flex items-center justify-center h-16 w-16 bg-app-muted border border-app-border rounded-2xl mb-4">
          <Icon icon="ph:shield-check-duotone" class="text-3xl text-app-brand" />
        </div>
        <h3 class="text-2xl font-bold text-slate-900 tracking-tight">Admin access</h3>
        <p class="text-sm text-slate-600">{{ subtitle }}</p>
      </div>

      <form @submit.prevent="submit" class="space-y-8">
        <div class="space-y-2">
          <label for="username" class="ui-field-label">Username</label>
          <input id="username" v-model="username" type="text" autocomplete="username" class="ui-input" required />
        </div>
        <div class="space-y-2">
          <label for="password" class="ui-field-label">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            placeholder="••••••••"
            autocomplete="current-password"
            class="ui-input"
            required
          />
        </div>
        <div class="pt-4">
          <button type="submit" class="ui-btn-primary w-full" :disabled="busy">
            {{ busy ? 'Signing in…' : 'Sign in' }}
          </button>
        </div>
      </form>

      <p v-if="error" class="text-red-700 text-sm text-center mt-6" role="alert">Error: {{ error }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Icon } from '@iconify/vue'
import { useAdminAuth } from '@/composables/useAdminAuth'

defineProps({ subtitle: { type: String, default: 'Login to continue.' } })

const { login } = useAdminAuth()
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

const submit = async () => {
  busy.value = true
  error.value = ''
  const r = await login(username.value, password.value)
  busy.value = false
  if (!r.ok) error.value = r.error
  else password.value = ''
}
</script>
