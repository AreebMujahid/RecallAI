import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import api from '../services/api'

type User = { id: string; name: string; email: string }
type AuthContextValue = {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue>(null!)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('recall-token')
    if (!token) {
      setLoading(false)
      return
    }
    api.get('/auth/me').then(({ data }) => setUser(data)).catch(() => localStorage.removeItem('recall-token')).finally(() => setLoading(false))
  }, [])

  const saveSession = (data: { access_token: string; user: User }) => {
    localStorage.setItem('recall-token', data.access_token)
    setUser(data.user)
  }
  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password })
    saveSession(data)
  }
  const register = async (name: string, email: string, password: string) => {
    const { data } = await api.post('/auth/register', { name, email, password })
    saveSession(data)
  }
  const logout = () => {
    localStorage.removeItem('recall-token')
    setUser(null)
  }
  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
