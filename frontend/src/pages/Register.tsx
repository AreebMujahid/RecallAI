import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import AuthPanel from '../components/common/AuthPanel'

export default function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await register(name, email, password); navigate('/app') } catch (err: any) { setError(err.response?.data?.detail || err.message || 'Unable to create account') } finally { setBusy(false) }
  }
  return <AuthPanel title="Create your account" subtitle="Start building durable knowledge." footer={<>Already have an account? <Link to="/login">Sign in</Link></>}>
    <form onSubmit={submit} className="auth-form">
      {error && <div className="form-error">{error}</div>}
      <label>Full name<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" /></label>
      <label>Email address<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
      <label>Password<div className="password-input"><input type={visible ? 'text' : 'password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 8 characters" /><button type="button" onClick={() => setVisible(!visible)} aria-label="Toggle password visibility">{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
      <button className="button primary auth-submit" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</button>
    </form>
  </AuthPanel>
}
