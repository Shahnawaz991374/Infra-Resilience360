import axios from 'axios'
import { API_BASE } from '../services/apiBase'

export const api = axios.create({
  baseURL: API_BASE,
})

api.interceptors.response.use(
  (r) => r,
  (err: unknown) => {
    const ax = err as { message?: string; response?: unknown }
    if (!ax?.response) {
      console.error('[API] Axios network error', ax?.message ?? err)
    }
    return Promise.reject(err)
  },
)
