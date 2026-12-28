import axios from 'axios'
import { supabase } from './supabase'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api' })
api.interceptors.request.use(async (config) => {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null
  if (session?.access_token) config.headers.Authorization = `Bearer ${session.access_token}`
  return config
})

export function apiError(error: unknown, fallback: string) {
  const detail = axios.isAxiosError(error) ? error.response?.data?.detail : null
  return typeof detail === 'string' && detail ? detail : fallback
}

export default api
