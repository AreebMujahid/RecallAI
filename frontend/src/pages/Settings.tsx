import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import api from '../services/api'

export default function Settings() {
  const { user } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [message, setMessage] = useState('')
  const save = async () => {
    await api.put('/auth/me', { name })
    setMessage('Profile saved')
  }
  return (
    <div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Settings</p><h1>Account</h1></div></header>
      <section className="panel quiz-setup">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button className="button primary" onClick={save}>Save profile</button>
        {message && <p>{message}</p>}
      </section>
    </div>
  )
}
