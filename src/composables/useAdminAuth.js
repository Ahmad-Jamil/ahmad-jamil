import { ref } from 'vue'
import { API_ENDPOINTS } from '@/config/api'

// Module-level state: shared by every component that calls useAdminAuth().
// The session itself lives in an HttpOnly cookie set by the server; nothing
// secret is kept in JS or web storage.
const isAuthenticated = ref(false)
const checked = ref(false)
let checking = null

async function checkSession() {
  if (checked.value) return isAuthenticated.value
  if (!checking) {
    checking = fetch(API_ENDPOINTS.AUTH, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((d) => {
        isAuthenticated.value = !!d.authenticated
      })
      .catch(() => {
        isAuthenticated.value = false
      })
      .finally(() => {
        checked.value = true
        checking = null
      })
  }
  await checking
  return isAuthenticated.value
}

async function login(username, password) {
  let res
  try {
    res = await fetch(API_ENDPOINTS.AUTH, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  } catch (_) {
    return { ok: false, error: 'Cannot connect to server. Please check your connection.' }
  }
  if (res.ok) {
    isAuthenticated.value = true
    checked.value = true
    return { ok: true }
  }
  const map = { 401: 'Invalid username or password.', 429: 'Too many attempts. Try again later.' }
  return { ok: false, error: map[res.status] || 'Authentication failed.' }
}

async function logout() {
  try {
    await fetch(API_ENDPOINTS.AUTH, { method: 'DELETE', credentials: 'same-origin' })
  } finally {
    isAuthenticated.value = false
  }
}

export function useAdminAuth() {
  return { isAuthenticated, checked, checkSession, login, logout }
}
