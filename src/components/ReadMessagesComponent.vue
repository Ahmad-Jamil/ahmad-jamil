<template>
  <div class="space-y-16">
      
      <!-- Authentication Interface -->
      <AdminLogin v-if="!isAuthenticated" subtitle="Login to view messages." />

      <!-- Secure Messages Dashboard -->
      <div v-if="isAuthenticated" class="space-y-24">
        <header class="text-center space-y-6">
          <div class="ui-eyebrow mx-auto">
            Terminal Admin
          </div>
          <h1 class="ui-h1">
            Incoming <br/>
            <span class="text-app-brand">Messages.</span>
          </h1>
          <p class="ui-lead max-w-2xl mx-auto">
            Managing secure communication modules and external visitor inquiries.
          </p>
        </header>

        <div class="space-y-8 max-w-4xl mx-auto">
          <div class="flex items-center justify-between px-2 pb-4 border-b border-app-border">
             <span class="text-sm text-slate-600">Messages: {{ messages.length }}</span>
             <span class="text-sm text-app-brand font-medium">Authenticated</span>
          </div>

          <p v-if="authError" class="text-red-700 text-sm text-center" role="alert">{{ authError }}</p>
          <div
            v-for="message in messages"
            :key="message._id"
            class="ui-card ui-card-hover p-6 sm:p-8 overflow-hidden"
          >
            <div class="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
              <div class="flex items-center gap-6">
                 <div class="h-12 w-12 bg-app-muted border border-app-border flex items-center justify-center shrink-0 rounded-xl">
                    <Icon icon="ph:terminal-window-duotone" class="text-xl text-slate-500" />
                 </div>
                 <div>
                    <p class="text-xs text-slate-500">From</p>
                    <h2 class="text-lg font-semibold text-slate-900 tracking-tight">{{ message.name }}</h2>
                 </div>
              </div>
              <div class="px-3 py-1.5 bg-app-muted border border-app-border rounded-full">
                <span class="text-xs text-slate-600">{{ message.datetime }}</span>
              </div>
            </div>

            <div class="relative z-10 p-5 bg-app-muted border border-app-border rounded-xl">
               <p class="text-slate-700 leading-relaxed">
                {{ message.message }}
              </p>
            </div>
            
            <div class="relative z-10 mt-8 flex justify-end gap-6">
               <button class="text-sm font-medium text-red-700 hover:underline underline-offset-4" @click="deleteMessage(message._id)">Delete</button>
            </div>
          </div>
        </div>
        
        <div class="text-center py-12">
           <p class="text-sm text-slate-500">End of messages</p>
        </div>
      </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { API_ENDPOINTS } from '@/config/api';
import { api } from '@/composables/useApi';
import { useAdminAuth } from '@/composables/useAdminAuth';
import AdminLogin from './AdminLogin.vue';

const { isAuthenticated } = useAdminAuth();
const messages = ref([]);
const authError = ref('');

const fetchMessages = async () => {
  authError.value = '';
  try {
    messages.value = await api(API_ENDPOINTS.MESSAGES);
  } catch (error) {
    authError.value = `Failed to fetch messages. ${error.message}`;
  }
};

const deleteMessage = async (id) => {
  if (!window.confirm('Delete this message permanently?')) return;
  try {
    await api(API_ENDPOINTS.MESSAGES, { method: 'DELETE', query: { id } });
    messages.value = messages.value.filter((m) => m._id !== id);
  } catch (error) {
    authError.value = `Failed to delete message. ${error.message}`;
  }
};

watch(isAuthenticated, (v) => { if (v) fetchMessages(); }, { immediate: true });
</script>
