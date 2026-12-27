import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import AuthPanel from '../components/common/AuthPanel'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await login(email, password); navigate('/app') } catch (err: any) { setError(err.response?.data?.detail || err.message || 'Unable to log in') } finally { setBusy(false) }
  }
  return <AuthPanel title="Welcome back" subtitle="Continue strengthening your knowledge." footer={<>New to RecallAI? <Link to="/register">Create an account</Link></>}>
    <form onSubmit={submit} className="auth-form">
      {error && <div className="form-error">{error}</div>}
      <label>Email address<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
      <label>Password<div className="password-input"><input type={visible ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" /><button type="button" onClick={() => setVisible(!visible)} aria-label="Toggle password visibility">{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
    </form>
  </AuthPanel>
}
