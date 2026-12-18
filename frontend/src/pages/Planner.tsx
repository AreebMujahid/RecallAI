import { useEffect, useState } from 'react'
import api from '../services/api'
import { listStore, putStore, newId } from '../services/localStore'

export default function Planner() {
  const [courses, setCourses] = useState<any[]>([])
  const [form, setForm] = useState({ course_id: '', mode: 'automatic', algorithm: 'astar', minutes: 60, target: 0.75 })
  const [plan, setPlan] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => { listStore<any>('courses').then((data) => { setCourses(data); if (data[0]) setForm((value) => ({ ...value, course_id: data[0].id })) }) }, [])
  const run = async () => {
    setError('')
    try {
      const concepts = (await listStore<any>('concepts')).filter((item) => item.course_id === form.course_id)
      const mastery = await listStore<any>('mastery')
      const enriched = concepts.map((item) => ({ ...item, mastery: mastery.find((row) => row.id === `${form.course_id}:${item.name}`)?.p_mastery ?? item.mastery ?? 0.35 }))
      const { data } = await api.post('/planner', { ...form, concepts: enriched })
      const record = { id: newId('plan_'), course_id: form.course_id, ...data }
      await putStore('plans', record)
      setPlan(record)
    } catch (err: any) { setError(err.response?.data?.detail || 'Could not build a plan') }
  }
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Study Planner</p><h1>A* and IDA* plans</h1></div></header>
    {error && <div className="form-error">{error}</div>}
    <section className="panel quiz-setup">
      <label>Course<select value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
      <label>Mode<select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="automatic">Automatic</option><option value="manual">Manual</option></select></label>
      <label>Algorithm<select value={form.algorithm} onChange={(e) => setForm({ ...form, algorithm: e.target.value })}><option value="astar">A*</option><option value="ida">IDA*</option></select></label>
      <label>Minutes<input type="number" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })} /></label>
      <label>Target mastery<input type="number" min={0.4} max={1} step={0.05} value={form.target} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} /></label>
      <button className="button primary" onClick={run}>Build plan</button>
    </section>
    {plan && <section className="panel"><p>{plan.message}</p><p>{plan.algorithm} · {plan.estimated_minutes} min · nodes {plan.nodes_expanded} · {plan.complete ? 'complete' : 'partial'}</p><ol>{plan.path.map((step: any, index: number) => <li key={index}>{step.activity} {step.concept} · {step.minutes} min</li>)}</ol></section>}
  </div>
}
