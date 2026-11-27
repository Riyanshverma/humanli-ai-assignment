import axios from 'axios'

const TOKEN_KEY = 'helpdesk_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
})

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    // token expired or user removed - drop the session and go back to login
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.location.assign('/login')
    }
    return Promise.reject(error)
  },
)

export function errorMessage(error) {
  const data = error.response?.data
  if (data?.details?.length) {
    return data.details.map((d) => d.message).join('. ')
  }
  return data?.message || error.message || 'Something went wrong'
}

export default api
