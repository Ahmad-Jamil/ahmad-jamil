// API base URL. Same-origin by default (Vercel serves the site and /api together).
// Set VUE_APP_API_URL only if the API is hosted elsewhere.
export const API_BASE_URL = process.env.VUE_APP_API_URL || '';

export const API_ENDPOINTS = {
  AUTH: `${API_BASE_URL}/api/auth`,
  MESSAGES: `${API_BASE_URL}/api/messages`,
  RESUME: `${API_BASE_URL}/api/resume`,
  PROJECTS: `${API_BASE_URL}/api/projects`,
  REFERENCES: `${API_BASE_URL}/api/references`,
};
