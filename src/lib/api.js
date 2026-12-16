export const API_BASE = ''

const AUTH_KEY = 'cu_auth'
const PROFILE_KEY = 'cu_profile'

export function getAuth() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY))
  } catch {
    return null
  }
}
export function setAuth(a) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(a))
}
export function clearAuth() {
  localStorage.removeItem(AUTH_KEY)
  localStorage.removeItem(PROFILE_KEY)
}
export function getProfile() {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY))
  } catch {
    return null
  }
}
export function setProfile(p) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
}

let refreshPromise = null
function refresh() {
  const a = getAuth()
  if (!a?.refreshToken) return Promise.resolve(null)
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: a.refreshToken }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAuth(d)
        return d
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export async function api(path, { method = 'GET', body, form, auth = true } = {}) {
  const doFetch = (token) => {
    const headers = {}
    if (token) headers.Authorization = `Bearer ${token}`
    if (!form && body) headers['Content-Type'] = 'application/json'
    return fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: form ? form : body ? JSON.stringify(body) : undefined,
      cache: method === 'GET' ? 'no-store' : undefined,
    })
  }

  let res = await doFetch(auth ? getAuth()?.accessToken : null)

  if (res.status === 401 && auth && getAuth()) {
    const d = await refresh()
    if (d) res = await doFetch(d.accessToken)
  }

  if (res.status === 401 && auth) {
    clearAuth()
    window.location.hash = '/'
    window.location.reload()
  }

  if (res.status === 204) return null
  const ct = res.headers.get('content-type') || ''
  const data = ct.includes('json') ? await res.json().catch(() => null) : await res.text()
  if (!res.ok) {
    const message =
      (data && (data.title || data.detail)) ||
      (data && data.errors && Object.values(data.errors).flat().join(', ')) ||
      `Request failed (${res.status})`
    const err = new Error(message)
    err.status = res.status
    err.data = data
    throw err
  }
  return data
}

const qsApi = (base, params = {}) => {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, v)
  })
  const s = q.toString()
  return api(`${base}${s ? `?${s}` : ''}`)
}

export const authApi = {
  login: (email, password) => api('/api/v1/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  forgotPassword: (email) => api('/api/v1/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (b) => api('/api/v1/auth/reset-password', { method: 'POST', body: b, auth: false }),
  profile: () => api('/api/v1/auth/profile'),
  updateProfile: (b) => api('/api/v1/auth/profile', { method: 'PUT', body: b }),
  uploadPhoto: (form) => api('/api/v1/auth/profile/photo', { method: 'POST', form }),
  changePassword: (b) => api('/api/v1/auth/change-password', { method: 'POST', body: b }),
  sessions: () => api('/api/v1/auth/sessions'),
  notificationPreferences: () => api('/api/v1/auth/notification-preferences'),
  saveNotificationPreferences: (b) => api('/api/v1/auth/notification-preferences', { method: 'PUT', body: b }),
  revokeSession: (id) => api(`/api/v1/auth/sessions/${id}`, { method: 'DELETE' }),
  revokeOtherSessions: () => api('/api/v1/auth/sessions/others', { method: 'DELETE' }),
}

export const schoolsApi = {
  list: () => api('/api/v1/schools', { auth: false }),
  create: (b) => api('/api/v1/admin/schools', { method: 'POST', body: b }),
}

export const usersApi = {
  createAdmin: (b) => api('/api/v1/admin/administrators', { method: 'POST', body: b }),
  patch: (id, b) => api(`/api/v1/admin/users/${id}`, { method: 'PATCH', body: b }),
  delete: (id) => api(`/api/v1/admin/users/${id}`, { method: 'DELETE' }),
  // The real activate/deactivate switch for institution administrators (200 for SuperAdmin).
  suspend: (id, isSuspended, reason) => api(`/api/v1/admin/users/${id}/suspension`, { method: 'PATCH', body: { isSuspended, reason } }),
}

export const adminApi = {
  pending: (params = {}) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, v)
    })
    const s = q.toString()
    return api(`/api/v1/admin/content/pending${s ? `?${s}` : ''}`)
  },
  analytics: () => api('/api/v1/admin/analytics'),
  institutionStats: () => api('/api/v1/institution/stats'),
  weeklyActiveStudents: (institutionId) => api(`/api/v1/institution/stats/weekly-active-students?institutionId=${institutionId}`),
  platformSettings: () => api('/api/v1/admin/platform-settings'),
  savePlatformSettings: (b) => api('/api/v1/admin/platform-settings', { method: 'PUT', body: b }),
  departments: () => api('/api/v1/departments'),
  school: (id) => api(`/api/v1/admin/schools/${id}`),
  updateSchoolStructureSettings: (institutionId, body) => api(`/api/v1/admin/schools/${institutionId}/structure/settings`, { method: 'PUT', body }),
  createSchoolStructureItem: (institutionId, kind, body) => api(`/api/v1/admin/schools/${institutionId}/structure/${kind}`, { method: 'POST', body }),
  updateSchoolStructureItem: (institutionId, kind, id, body) => api(`/api/v1/admin/schools/${institutionId}/structure/${kind}/${id}`, { method: 'PUT', body }),
  deleteSchoolStructureItem: (institutionId, kind, id) => api(`/api/v1/admin/schools/${institutionId}/structure/${kind}/${id}`, { method: 'DELETE' }),
  audit: (params) => qsApi('/api/v1/admin/audit', params),
  schools: (params) => qsApi('/api/v1/admin/schools', params),
  setSchoolStatus: (id, isActive) => api(`/api/v1/admin/schools/${id}/status`, { method: 'PATCH', body: { isActive } }),
  updateSchool: (id, body) => api(`/api/v1/admin/schools/${id}`, { method: 'PATCH', body }),
  deleteSchool: (id) => api(`/api/v1/admin/schools/${id}`, { method: 'DELETE' }),
  administrators: (params) => qsApi('/api/v1/admin/administrators', params),
  updateAdministrator: (id, body) => api(`/api/v1/admin/administrators/${id}`, { method: 'PATCH', body }),
  inviteAdministrator: (body) => api('/api/v1/admin/administrators/invite', { method: 'POST', body }),
  users: (params) => qsApi('/api/v1/admin/users', params),
}

export const contentApi = {
  list: (params = {}) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') q.set(k, v)
    })
    const s = q.toString()
    return api(`/api/v1/content${s ? `?${s}` : ''}`)
  },
  create: (body) => api('/api/v1/content', { method: 'POST', body }),
  get: (id) => api(`/api/v1/content/${id}`),
  update: (id, body) => api(`/api/v1/content/${id}`, { method: 'PATCH', body }),
  setStatus: (id, status, extra = {}) => api(`/api/v1/content/${id}/status`, { method: 'PATCH', body: { status, ...extra } }),
  remove: (id) => api(`/api/v1/content/${id}`, { method: 'DELETE' }),
}

// Contract §17: calendar approvals (publish / reject with reason).
export const calendarApi = {
  manage: (institutionId) => api(`/api/v1/calendar/manage?institutionId=${institutionId}`),
  publish: (id) => api(`/api/v1/calendar/${id}/publish`, { method: 'POST', body: {} }),
  reject: (id, reason) => api(`/api/v1/calendar/${id}/reject`, { method: 'POST', body: { reason } }),
};
// Contract §11: SuperAdmin provisions institution lead administrators.
export const adminsApi = {
  createLead: (b) => api('/api/v1/admin/lead-administrators', { method: 'POST', body: b }),
};
