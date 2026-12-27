<template>
  <div>
    <header class="reveal max-w-3xl space-y-5 pb-12 sm:pb-16">
      <h1 class="ui-h1">Contact</h1>
      <p class="ui-lead">
        Hiring for a senior engineering role, or want to talk about a team you're building? Email is the fastest way to reach me. I usually reply within two working days.
      </p>
    </header>

    <div class="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20 border-t border-app-border pt-12">
      <!-- Direct channels -->
      <section aria-labelledby="direct-title" class="space-y-8">
        <h2 id="direct-title" class="ui-h2">Reach me directly</h2>
        <dl class="divide-y divide-app-border border-y border-app-border">
          <div class="py-5 space-y-1">
            <dt class="text-sm text-app-textMuted">Email</dt>
            <dd><a :href="`mailto:${PROFILE.email}`" class="text-lg font-medium hover:text-app-brand break-all">{{ PROFILE.email }}</a></dd>
          </div>
          <div class="py-5 space-y-1">
            <dt class="text-sm text-app-textMuted">Phone</dt>
            <dd><a :href="`tel:${PROFILE.phone.replace(/\s/g, '')}`" class="text-lg font-medium hover:text-app-brand">{{ PROFILE.phone }}</a></dd>
          </div>
          <div v-if="PROFILE.linkedin" class="py-5 space-y-1">
            <dt class="text-sm text-app-textMuted">LinkedIn</dt>
            <dd><a :href="PROFILE.linkedin" target="_blank" rel="noopener" class="text-lg font-medium hover:text-app-brand">View profile</a></dd>
          </div>
          <div class="py-5 space-y-1">
            <dt class="text-sm text-app-textMuted">Based in</dt>
            <dd class="text-lg font-medium">{{ PROFILE.location }}</dd>
          </div>
        </dl>
      </section>

      <!-- Message form -->
      <section aria-labelledby="form-title" class="ui-card p-6 sm:p-8 space-y-6">
        <div class="space-y-2">
          <h2 id="form-title" class="ui-h2">Send a message</h2>
          <p class="text-app-textMuted">Include your email or phone number so I can get back to you.</p>
        </div>

        <div v-if="successMessage" role="status" aria-live="polite" class="flex items-start gap-3 rounded-lg bg-app-brandSoft p-4 text-app-brand">
          <Icon icon="ph:check-circle-fill" class="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{{ successMessage }}</span>
        </div>
        <div v-if="errorMessage" role="alert" class="flex items-start gap-3 rounded-lg bg-red-50 p-4 text-red-800">
          <Icon icon="ph:warning-circle-fill" class="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{{ errorMessage }}</span>
        </div>

        <form class="space-y-5" @submit.prevent="sendMessage">
          <!-- Honeypot: hidden from people, bots fill it in -->
          <input v-model="website" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="hidden" />

          <div class="space-y-2">
            <label for="senderName" class="ui-field-label">Name</label>
            <input
              id="senderName"
              v-model="senderName"
              type="text"
              maxlength="100"
              autocomplete="name"
              placeholder="Jane Smith, Acme Corp"
              class="ui-input"
              required
            />
          </div>

          <div class="space-y-2">
            <label for="message" class="ui-field-label">Message</label>
            <textarea
              id="message"
              v-model="message"
              rows="7"
              :maxlength="MAX_LEN"
              placeholder="The role, the team, and how I can reach you."
              class="ui-textarea"
              aria-describedby="message-count"
              required
            ></textarea>
            <p id="message-count" class="text-right text-sm text-app-textMuted tabular-nums">{{ message.length }}/{{ MAX_LEN }}</p>
          </div>

          <button type="submit" :disabled="sending" class="ui-btn-primary w-full">
            <Icon icon="ph:paper-plane-tilt" class="h-4 w-4" aria-hidden="true" />
            {{ sending ? 'Sending…' : 'Send message' }}
          </button>
        </form>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { Icon } from '@iconify/vue';
import { API_ENDPOINTS } from '@/config/api';
import { PROFILE } from '@/config/profile';
import { api, ApiError } from '@/composables/useApi';

const MAX_LEN = 1000; // the API accepts up to 2000
const senderName = ref('');
const message = ref('');
const website = ref(''); // honeypot
const sending = ref(false);
const successMessage = ref('');
const errorMessage = ref('');

const sendMessage = async () => {
  if (sending.value) return;
  const name = senderName.value.trim();
  const text = message.value.trim();
  if (!name || !text) {
    errorMessage.value = 'Enter your name and a message.';
    successMessage.value = '';
    return;
  }

  sending.value = true;
  try {
    await api(API_ENDPOINTS.MESSAGES, {
      method: 'POST',
      body: { name, message: text, website: website.value },
    });
    senderName.value = '';
    message.value = '';
    successMessage.value = 'Message sent. I usually reply within two working days.';
    errorMessage.value = '';
  } catch (error) {
    successMessage.value = '';
    if (error instanceof ApiError && error.status === 429) {
      errorMessage.value = 'Too many messages from this connection. Try again in a few minutes, or email me directly.';
    } else if (error instanceof ApiError && error.status === 0) {
      errorMessage.value = error.message;
    } else {
      errorMessage.value = `The message wasn't sent. Try again, or email ${PROFILE.email}.`;
    }
  } finally {
    sending.value = false;
  }
};
</script>
