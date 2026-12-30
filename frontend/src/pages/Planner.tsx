import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StudyRoute, { type Plan, type PlanRequest } from '../components/planner/StudyRoute'
import api, { apiError } from '../services/api'

type Course = { id: string; name: string }
const UNITS = {
  minutes: { label: 'Minutes', max: 1440 },
  hours: { label: 'Hours', max: 24 },
  days: { label: 'Days', max: 84 },
  weeks: { label: 'Weeks', max: 12 },
}
type Unit = keyof typeof UNITS

export default function Planner() {
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [form, setForm] = useState({ course_id: '', mode: 'automatic', algorithm: 'astar', amount: 1, unit: 'hours' as Unit, daily: 60, target: 75 })
  const [result, setResult] = useState<{ plan: Plan; request: PlanRequest; course: string } | null>(null)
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
      const request = {
        course_id: form.course_id, mode: form.mode, algorithm: form.algorithm, target: form.target / 100,
        days: form.unit === 'weeks' ? form.amount * 7 : form.unit === 'days' ? form.amount : 1,
        minutes: form.unit === 'minutes' ? form.amount : form.unit === 'hours' ? form.amount * 60 : form.daily,
      }
      const { data } = await api.post<Plan>('/planner', request)
      setResult({ plan: data, request, course: courses?.find((course) => course.id === form.course_id)?.name ?? '' })
    } catch (err) {
      setError(apiError(err, 'Could not build a plan.'))
    } finally { setBusy(false) }
  }
  const multiDay = form.unit === 'days' || form.unit === 'weeks'
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="breadcrumb">Study planner</p><h1>Plan your study time</h1><p className="hint">Plan one session, or spread your topics over days or weeks.</p></div></header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {!courses ? (!error && <p role="status">Loading courses…</p>) : !courses.length ? (
      <div className="panel empty-state"><h2>Add a course to get started</h2><p>The planner uses topics from your course materials.</p><Link className="button primary" to="/app/courses">Open courses</Link></div>
    ) : <form className="panel quiz-setup study-form" onSubmit={run}>
      <fieldset className="study-fields" disabled={busy}>
        <div className="field-grid">
          <label>Course<select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
          <div className="time-fields">
            <label>Time available<input type="number" required min={1} max={UNITS[form.unit].max} value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></label>
            <label>Unit<select value={form.unit} onChange={(e) => {
              const unit = e.target.value as Unit
              setForm({ ...form, unit, amount: unit === 'minutes' ? 60 : Math.min(form.amount || 1, UNITS[unit].max) })
            }}>{(Object.keys(UNITS) as Unit[]).map((unit) => <option key={unit} value={unit}>{UNITS[unit].label}</option>)}</select></label>
          </div>
          {multiDay && <label>Study time per day (minutes)<input type="number" required min={10} max={720} value={form.daily || ''} onChange={(e) => setForm({ ...form, daily: Number(e.target.value) })} /></label>}
        </div>
        <details className="study-details"><summary>Planning options</summary><div className="detail-content field-grid">
          <label>Prioritize<select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="automatic">Topics below target</option><option value="manual">All topics</option></select></label>
          <label>Algorithm<select value={form.algorithm} onChange={(e) => setForm({ ...form, algorithm: e.target.value })}><option value="astar">A*</option><option value="ida">IDA*</option></select></label>
          <label>Target mastery (%)<input type="number" required min={40} max={100} step={5} value={form.target || ''} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} /></label>
        </div></details>
        <button className="button primary" disabled={busy}>{busy ? 'Building plan…' : 'Build study plan'}</button>
        {busy && <p className="hint" role="status">Finding a study sequence… The first plan for a course can take longer while its topics are named.</p>}
      </fieldset>
    </form>}
    {result && <StudyRoute key={result.plan.id} {...result} />}
  </div>
}
