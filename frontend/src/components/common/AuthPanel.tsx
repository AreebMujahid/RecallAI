import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export default function AuthPanel({ title, subtitle, footer, children }: { title: string; subtitle: string; footer: ReactNode; children: ReactNode }) {
  return (
    <div className="auth-page">
      <Link className="brand auth-brand" to="/"><span className="brand-mark">✦</span><span>RecallAI</span></Link>
      <section className="auth-card">
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {children}
        <div className="auth-footer">{footer}</div>
      </section>
    </div>
  )
}
