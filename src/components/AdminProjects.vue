<template>
  <div class="space-y-16">
      
      <!-- Authentication Interface -->
      <AdminLogin v-if="!isAuthenticated" subtitle="Login to edit projects." />

      <!-- ADMIN CONTENT -->
      <div v-else class="space-y-24">
        <!-- Header -->
        <section class="text-center space-y-6">
           <div class="ui-eyebrow mx-auto">
            Terminal Admin
          </div>
          <h1 class="ui-h1">
            Admin <br/>
            <span>Projects</span>
          </h1>
          <p class="ui-lead max-w-2xl mx-auto">
            Managing the project deployment ledger and MongoDB data modules.
          </p>
        </section>

        <!-- Global Actions -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-app-border pb-6">
          <button
            @click="addCompany"
            class="ui-btn-primary"
          >
            Add New Company
          </button>
          <button
            @click="refresh"
            class="ui-btn-ghost"
          >
            Refresh System
          </button>
        </div>

        <!-- Feedback Messages -->
        <transition name="fade">
          <div v-if="pageSuccess" class="p-4 rounded-lg bg-app-brandSoft text-app-text font-medium">
            Success: {{ pageSuccess }}
          </div>
        </transition>
        <transition name="fade">
          <div v-if="pageError" class="p-4 rounded-lg bg-red-50 text-red-800 font-medium">
            System Error: {{ pageError }}
          </div>
        </transition>

        <!-- Companies Interface -->
        <section class="space-y-32">
          <div
            v-for="(company, cIdx) in companies"
            :key="company._key"
            class="space-y-16"
          >
            <!-- Sticky Company Header -->
            <div
              class="sticky top-24 z-10 bg-app-bg/90 backdrop-blur-xl
                     py-6 border-b border-app-border flex flex-col md:flex-row items-center justify-between gap-6"
            >
              <div class="w-full max-w-md space-y-2">
                <label class="ui-field-label">Company</label>
                <input
                  v-model="company.company"
                  type="text"
                  class="ui-input text-xl sm:text-2xl font-semibold"
                  placeholder="SOURCE_NAME"
                />
              </div>
              <div class="flex gap-4">
                <button
                  @click="addProject(cIdx)"
                  class="ui-btn-ghost"
                >
                  + Add Project Module
                </button>
                <button
                  @click="saveCompany(cIdx)"
                  class="ui-btn-primary"
                >
                  Commit Changes
                </button>
              </div>
            </div>

            <!-- Projects Grid -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <div
                v-for="(project, pIdx) in company.projects"
                :key="project._key"
                class="ui-card ui-card-hover p-8 sm:p-10 flex flex-col space-y-8"
              >
                <!-- Project Header -->
                <div class="flex items-start justify-between gap-6">
                  <div class="w-full space-y-2">
                    <label class="ui-field-label">Title</label>
                    <input
                      v-model="project.title"
                      type="text"
                      class="ui-input text-lg font-semibold"
                      placeholder="PROJECT_ID"
                    />
                  </div>
                  <button
                    @click="removeProject(cIdx, pIdx)"
                    class="h-11 w-11 bg-app-muted border border-app-border flex items-center justify-center rounded-xl text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors"
                  >
                    <Icon icon="ph:trash-duotone" class="text-xl" />
                  </button>
                </div>

                <!-- Description -->
                <div class="space-y-2">
                  <label class="ui-field-label">Description</label>
                  <textarea
                    v-model="project.description"
                    rows="5"
                    class="ui-textarea"
                    placeholder="What the system does, then one result per line:&#10;- Cut report generation time from 40 s to 3 s&#10;- Migrated 2M records with zero downtime"
                  ></textarea>
                  <TextFormatHint :text="project.description" />
                </div>

                <!-- NEW: Timeline Fields -->
                <div class="grid grid-cols-2 gap-6">
                  <div class="space-y-2">
                    <label class="ui-field-label">Start Date</label>
                    <input
                      v-model="project.startDate"
                      type="date"
                      class="ui-input"
                    />
                  </div>
                  <div class="space-y-2">
                    <label class="ui-field-label">End Date</label>
                    <input
                      v-model="project.endDate"
                      type="date"
                      class="ui-input"
                    />
                  </div>
                </div>

                <!-- Tags -->
                <div class="space-y-2">
                  <label class="ui-field-label">Technologies (CSV)</label>
                  <input
                    v-model="project._tagsCsv"
                    type="text"
                    class="ui-input"
                    placeholder="VUE, TAILWIND, MONGODB"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { API_ENDPOINTS } from '@/config/api'
import { api } from '@/composables/useApi'
import { useAdminAuth } from '@/composables/useAdminAuth'
import AdminLogin from './AdminLogin.vue'
import TextFormatHint from './TextFormatHint.vue'
import { Icon } from '@iconify/vue'

const { isAuthenticated } = useAdminAuth()

const companies = ref([])
const pageError = ref('')
const pageSuccess = ref('')

// Normalize data coming from backend
const normalizeCompany = (c) => ({
  _id: c?._id,
  _key: c?._id || crypto.randomUUID(),
  company: c?.company || '',
  projects: Array.isArray(c?.projects)
    ? c.projects.map((p) => ({
        _key: crypto.randomUUID(),
        title: p?.title || '',
        description: p?.description || '',
        tags: Array.isArray(p?.tags) ? p.tags : [],
        _tagsCsv: Array.isArray(p?.tags) ? p.tags.join(', ') : '',
        // ✅ Fix date format for input[type=date]
        startDate: p?.startDate ? p.startDate.substring(0, 10) : '',
        endDate: p?.endDate ? p.endDate.substring(0, 10) : '',
      }))
    : [],
})

const refresh = async () => {
  pageError.value = ''
  pageSuccess.value = ''
  try {
    const data = await api(API_ENDPOINTS.PROJECTS, { query: { fresh: 1 } })
    companies.value = Array.isArray(data) ? data.map(normalizeCompany) : []
  } catch (e) {
    pageError.value = `Failed to fetch projects. ${e.message}`
  }
}

const addCompany = () => {
  companies.value.unshift(normalizeCompany({ company: '', projects: [] }))
}

const addProject = (cIdx) => {
  companies.value[cIdx].projects.push({
    _key: crypto.randomUUID(),
    title: '',
    description: '',
    tags: [],
    _tagsCsv: '',
    startDate: '',
    endDate: '',
  })
}

const removeProject = (cIdx, pIdx) => {
  companies.value[cIdx].projects.splice(pIdx, 1)
}

const saveCompany = async (cIdx) => {
  pageError.value = ''
  pageSuccess.value = ''

  const c = companies.value[cIdx]

  const payload = {
    _id: c._id || undefined,
    company: (c.company || '').trim(),
    projects: (c.projects || []).map((p) => ({
      title: (p.title || '').trim(),
      description: (p.description || '').trim(),
      tags: String(p._tagsCsv || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),

      // ✅ FIX: include dates
      startDate: p.startDate || null,
      endDate: p.endDate || null,
    })),
  }

  if (!payload.company) {
    pageError.value = 'Company name is required.'
    return
  }

  // ✅ Validate date ranges
  for (const p of payload.projects) {
    if (p.startDate && p.endDate && p.endDate < p.startDate) {
      pageError.value = 'End date cannot be before start date.'
      return
    }
  }

  try {
    await api(API_ENDPOINTS.PROJECTS, { method: 'POST', body: payload })
    pageSuccess.value = 'Saved successfully.'
    await refresh()
  } catch (e) {
    pageError.value = `Failed to save company. ${e.message}`
  }
}

watch(isAuthenticated, (v) => { if (v) refresh() }, { immediate: true })
</script>
