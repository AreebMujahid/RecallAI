import { useEffect, useState } from 'react'
import { Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import api, { apiError } from '../services/api'

type Course = { id: string; name: string }
type Step = { activity: string; concept: string; minutes: number }
type Plan = {
  path: Step[]; complete: boolean; algorithm: string; message: string
  estimated_minutes?: number; budget_minutes?: number; target_mastery?: number
  nodes_expanded?: number; execution_time?: number
}

export default function Planner() {
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [form, setForm] = useState({ course_id: '', mode: 'automatic', algorithm: 'astar', minutes: 60, target: 75 })
  const [result, setResult] = useState<{ plan: Plan; course: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.get<Course[]>('/courses').then(({ data }) => {
      setCourses(data)
      setForm((value) => ({ ...value, course_id: data[0]?.id ?? '' }))
    }).catch((err) => setError(apiError(err, 'Could not load courses.')))
  }, [])
  const run = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !form.course_id) return
    setError('')
    setBusy(true)
    setResult(null)
    try {
      const { data } = await api.post<Plan>('/planner', { ...form, target: form.target / 100 })
      setResult({ plan: data, course: courses?.find((course) => course.id === form.course_id)?.name ?? '' })
    } catch (err) {
      setError(apiError(err, 'Could not build a plan.'))
    } finally { setBusy(false) }
  }
  const plan = result?.plan
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="breadcrumb">Study planner</p><h1>Plan a study session</h1><p className="hint">Get an ordered list of topics to study or review in the time you have.</p></div></header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!courses ? (!error && <p role="status">Loading courses…</p>) : !courses.length ? (
      <div className="panel empty-state"><h2>Add a course to get started</h2><p>The planner uses topics from your course materials.</p><Link className="button primary" to="/app/courses">Open courses</Link></div>
    ) : <form className="panel quiz-setup study-form" onSubmit={run}>
      <fieldset className="study-fields" disabled={busy}>
        <div className="field-grid">
          <label>Course<select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
          <label>Available time (minutes)<input type="number" required min={1} value={form.minutes || ''} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })} /></label>
        </div>
        <details className="study-details"><summary>Planning options</summary><div className="detail-content field-grid">
          <label>Prioritize<select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="automatic">Topics below target</option><option value="manual">All topics</option></select></label>
          <label>Algorithm<select value={form.algorithm} onChange={(e) => setForm({ ...form, algorithm: e.target.value })}><option value="astar">A*</option><option value="ida">IDA*</option></select></label>
          <label>Target mastery (%)<input type="number" required min={40} max={100} step={5} value={form.target || ''} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} /></label>
        </div></details>
        <button className="button primary" disabled={busy}>{busy ? 'Building plan…' : 'Build study plan'}</button>
        {busy && <p className="hint" role="status">Finding a study sequence…</p>}
      </fieldset>
    </form>}
    {plan && <section className="panel plan-result" aria-label="Study plan">
      <header><p className="breadcrumb">{result?.course}</p><h2>{plan.path.length ? 'Your study plan' : plan.complete ? 'Already at your target' : 'No study plan yet'}</h2></header>
      {plan.path.length ? <>
        <p className="notice" role="status"><Clock3 size={16} aria-hidden="true" /> {plan.estimated_minutes} of {plan.budget_minutes} minutes · {plan.complete ? 'Target reachable' : 'Partial plan'}</p>
        <p className="hint">{plan.complete ? 'These steps fit your time and reach the target in the model.' : 'These steps fit your time but do not reach the full target.'}</p>
        <ol className="plan-steps">{plan.path.map((step, index) => <li key={index}><div><small>{step.activity}</small><strong>{step.concept}</strong></div><span>{step.minutes} min</span></li>)}</ol>
      </> : <p className="hint" role="status">{plan.complete ? 'No additional study steps were needed for the selected target.' : plan.message}</p>}
      {plan.nodes_expanded != null && <details className="study-details"><summary>Calculation details</summary><p className="hint">{plan.algorithm} · {plan.nodes_expanded} nodes expanded · {Math.round((plan.target_mastery ?? 0) * 100)}% target mastery</p></details>}
    </section>}
  </div>
}
