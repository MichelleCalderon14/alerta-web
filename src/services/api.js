import axios from 'axios'

// VITE_API_URL = URL base del backend SIN /api  (ej: http://localhost:8081)
// Si no está definido, se usa el proxy de Vite  (/api → http://localhost:8081/api)
const _raw = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const BASE_URL = _raw ? `${_raw}/api` : '/api'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// Inyectar superAdminId automáticamente en GETs
api.interceptors.request.use(config => {
  try {
    const user = JSON.parse(localStorage.getItem('alerta_user') || '{}')
    if (user?.id) {
      if (config.method === 'get') {
        config.params = { superAdminId: user.id, ...config.params }
      }
    }
  } catch { /* ignore */ }
  return config
})

// Manejar errores globales
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 403) {
      localStorage.removeItem('alerta_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api
