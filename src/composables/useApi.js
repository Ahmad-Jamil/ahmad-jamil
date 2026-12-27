import { useAdminAuth } from './useAdminAuth'

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

/**
 * fetch wrapper: JSON in/out, throws ApiError on non-2xx, network failures
 * become ApiError(0). A 401 on a protected call drops the admin session so the
 * login form is shown again.
 */
export async function api(url, { method = 'GET', body, query } = {}) {
  const qs = query ? '?' + new URLSearchParams(query).toString() : ''
  let res
  try {
    res = await fetch(url + qs, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    throw new ApiError(0, 'Cannot connect to server. Please check your connection.')
  }

  let data = null
  try {
    data = await res.json()
  } catch (_) {
    /* empty body */
  }

  if (!res.ok) {
    if (res.status === 401 && url.indexOf('/api/auth') === -1) {
      useAdminAuth().isAuthenticated.value = false
    }
    const detail = data?.details?.map((d) => d.message).join('; ')
    throw new ApiError(res.status, [data?.error || `Request failed (${res.status})`, detail].filter(Boolean).join(': '), data?.details)
  }
  return data
}
