import { ref } from 'vue'
import { API_ENDPOINTS } from '@/config/api'

// Public data shared by several pages. Each resource is fetched once per visit.

const resume = ref(emptyResume())
const resumeState = ref('idle') // idle | loading | ready | error
let resumeRequest = null

const projects = ref([])
const projectsState = ref('idle')
let projectsRequest = null

function emptyResume() {
  return {
    phonePrefix: '',
    mobileNumber: '',
    email: '',
    city: '',
    country: '',
    aboutMe: '',
    languages: [],
    experiences: [],
    education: [],
    skills: [],
    certificates: [],
  }
}

async function getJson(url) {
  const res = await fetch(url, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`Request to ${url} failed (${res.status})`)
  return res.json()
}

export function loadResume() {
  if (!resumeRequest) {
    resumeState.value = 'loading'
    resumeRequest = getJson(API_ENDPOINTS.RESUME)
      .then((data) => {
        const doc = Array.isArray(data) ? data[0] || {} : data || {}
        resume.value = {
          ...emptyResume(),
          ...doc,
          email: doc.email || doc.emailAddress || doc.mail || '',
          languages: Array.isArray(doc.languages) ? doc.languages : [],
          experiences: Array.isArray(doc.experiences) ? doc.experiences : [],
          education: Array.isArray(doc.education) ? doc.education : [],
          certificates: Array.isArray(doc.certificates) ? doc.certificates : [],
          skills: normalizeSkills(doc.skills),
        }
        resumeState.value = 'ready'
      })
      .catch((error) => {
        console.error('Failed to load resume.', error)
        resumeState.value = 'error'
        resumeRequest = null // allow a retry on the next page that asks
      })
  }
  return resumeRequest
}

export function loadProjects() {
  if (!projectsRequest) {
    projectsState.value = 'loading'
    projectsRequest = getJson(API_ENDPOINTS.PROJECTS)
      .then((data) => {
        projects.value = Array.isArray(data) ? data : []
        projectsState.value = 'ready'
      })
      .catch((error) => {
        console.error('Failed to load projects.', error)
        projectsState.value = 'error'
        projectsRequest = null
      })
  }
  return projectsRequest
}

export function useResume() {
  loadResume()
  return { resume, state: resumeState, reload: loadResume }
}

export function useProjects() {
  loadProjects()
  return { projects, state: projectsState, reload: loadProjects }
}

// Loads pdf-lib only when someone actually downloads the CV.
export async function downloadCv() {
  await loadResume()
  const { default: createResumePDF } = await import('../js/resumePDFGeneratorODFLib')
  return createResumePDF(resume.value)
}

/* ---------- skills ---------- */

function normalizeSkillItems(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .map((s) => {
      if (typeof s === 'string') return s.trim()
      if (s && typeof s === 'object') return String(s.name || s.skill || '').trim()
      return ''
    })
    .filter(Boolean)
}

// Skills are stored either as { category, skills: [] } or as { <category>: [] }.
export function normalizeSkills(rawSkills) {
  if (!Array.isArray(rawSkills)) return []
  return rawSkills
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      if ('category' in item) {
        const direct = normalizeSkillItems(item.skills)
        if (String(item.category || '').trim().toLowerCase() === 'skills' && direct.length === 0) {
          const backupKey = Object.keys(item).find(
            (k) => !['_id', 'category', 'skills', '__v'].includes(k) && Array.isArray(item[k])
          )
          if (backupKey) return { category: backupKey.trim(), skills: normalizeSkillItems(item[backupKey]) }
        }
        return { category: String(item.category || '').trim(), skills: direct }
      }
      const key = Object.keys(item).find((k) => k !== '_id')
      if (!key) return null
      return { category: key.trim(), skills: normalizeSkillItems(item[key]) }
    })
    .filter((x) => x && x.category && x.skills.length > 0)
}

export function formatCategoryName(name) {
  const s = String(name || '').replace(/_/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/* ---------- dates ---------- */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

// Parses the free-text dates used in the resume ("Feb 2022", "02/2022", "2022-02", "Present").
// Returns a Date, or null when it cannot tell.
export function parseLooseDate(value, now = new Date()) {
  if (value instanceof Date) return isNaN(value) ? null : value
  const s = String(value || '').trim().toLowerCase()
  if (!s) return null
  if (/^(present|now|current|today)$/.test(s)) return now
  let m = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{4})$/)
  if (m && MONTHS.includes(m[1])) return new Date(Number(m[2]), MONTHS.indexOf(m[1]), 1)
  m = s.match(/^(\d{1,2})[/.-](\d{4})$/)
  if (m) return new Date(Number(m[2]), Number(m[1]) - 1, 1)
  m = s.match(/^(\d{4})[/.-](\d{1,2})(?:[/.-]\d{1,2})?/)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, 1)
  m = s.match(/^(\d{4})$/)
  if (m) return new Date(Number(m[1]), 0, 1)
  return null
}

export function formatMonthYear(value) {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (isNaN(d)) return String(value)
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

export function formatRange(start, end) {
  const s = formatMonthYear(start)
  const e = end ? formatMonthYear(end) : ''
  if (s && e) return `${s} – ${e}`
  if (s) return `${s} – Present`
  return e
}

