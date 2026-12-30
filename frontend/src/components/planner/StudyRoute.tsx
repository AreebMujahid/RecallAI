import { useState } from 'react'
import { BookOpen, Clock3, Flag, GitCompareArrows, Play, RotateCcw } from 'lucide-react'
import { motion, MotionConfig } from 'framer-motion'
import { Link } from 'react-router-dom'
import api, { apiError } from '../../services/api'

type Step = { activity: string; concept: string; minutes: number; day?: number }
type Stop = { concept: string; minutes: number; sessions: number; study: boolean; end: number; index: number }
export type Plan = {
  id: string; path: Step[]; days?: number; minutes_per_day?: number; topics?: number; complete: boolean; algorithm: string; message: string
  estimated_minutes?: number; budget_minutes?: number; target_mastery?: number
  nodes_expanded?: number; peak_memory?: number
}
export type PlanRequest = { course_id: string; mode: string; algorithm: string; days: number; minutes: number; target: number }

const duration = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
const dayLabel = (day: number, total: number) => total > 7 ? `Week ${Math.ceil(day / 7)} · Day ${((day - 1) % 7) + 1}` : `Day ${day}`

// Back-to-back steps on one topic become a single stop.
function groupByDay(path: Step[]) {
  const days: { day: number; minutes: number; stops: Stop[] }[] = []
  let index = 0
  for (const step of path) {
    const number = step.day ?? 1
    let day = days.at(-1)
    if (day?.day !== number) days.push(day = { day: number, minutes: 0, stops: [] })
    day.minutes += step.minutes
    const last = day.stops.at(-1)
    if (last?.concept === step.concept) {
      last.minutes += step.minutes
      last.sessions += 1
      last.end = day.minutes
    } else day.stops.push({ concept: step.concept, minutes: step.minutes, sessions: 1, study: step.activity === 'Study', end: day.minutes, index: index++ })
  }
  return days
}

function Comparison({ plans }: { plans: Plan[] }) {
  const [astar, ida] = plans
  const metrics = [
    { label: 'Nodes expanded', values: plans.map((plan) => plan.nodes_expanded ?? 0), format: (value: number) => String(value) },
    { label: 'Peak memory', values: plans.map((plan) => (plan.peak_memory ?? 0) / 1024), format: (value: number) => `${value.toFixed(1)} KiB` },
    { label: 'Planned study time', values: plans.map((plan) => plan.estimated_minutes ?? 0), format: duration },
  ]
  const lower = (values: number[]) => values[0] === values[1] ? 'Both algorithms' : values[0] < values[1] ? 'A*' : 'IDA*'
  const sameTime = astar.estimated_minutes === ida.estimated_minutes
  return <div className="algo-compare" role="status">
    {metrics.map(({ label, values, format }) => <div key={label} className="algo-metric">
      <strong>{label}</strong>
      {plans.map((plan, index) => <div key={plan.algorithm} className="algo-row">
        <span>{plan.algorithm}</span>
        <div className="meter"><motion.i className={index ? 'alt' : ''} initial={{ scaleX: 0 }} animate={{ scaleX: values[index] / (Math.max(...values) || 1) }} transition={{ duration: 0.7, ease: 'easeOut' }} /></div>
        <span>{format(values[index])}</span>
      </div>)}
    </div>)}
    <p className="hint">
      {sameTime ? `Both plans use ${duration(astar.estimated_minutes ?? 0)}.` : `A* plans ${duration(astar.estimated_minutes ?? 0)} and IDA* plans ${duration(ida.estimated_minutes ?? 0)}.`}
      {' '}Fewest nodes: {lower(metrics[0].values)}. Least memory: {lower(metrics[1].values)}.
    </p>
  </div>
}

export default function StudyRoute({ plan, request, course }: { plan: Plan; request: PlanRequest; course: string }) {
  const [run, setRun] = useState(0)
  const [other, setOther] = useState<Plan | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const days = groupByDay(plan.path)
  const stops = days.flatMap((day) => day.stops)
  const totalDays = plan.days ?? 1
  const pace = Math.min(0.28, 3 / Math.max(1, stops.length))
  const budget = plan.budget_minutes || 1
  const used = plan.estimated_minutes ?? 0
  const compare = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post<Plan>('/planner', { ...request, algorithm: request.algorithm === 'ida' ? 'astar' : 'ida' })
      setOther(data)
    } catch (err) {
      setError(apiError(err, 'Could not compare the algorithms.'))
    } finally { setBusy(false) }
  }
  return <MotionConfig reducedMotion="user">
    <section className="panel plan-result" aria-label="Study plan">
      <header className="route-header">
        <div><p className="breadcrumb">{course}</p><h2>{plan.path.length ? 'Your study route' : plan.complete ? 'Already at your target' : 'No study plan yet'}</h2></div>
        {plan.path.length > 0 && <button type="button" className="button ghost" onClick={() => setRun((value) => value + 1)}><Play size={15} aria-hidden="true" /> Replay</button>}
      </header>
      {plan.path.length ? <div key={run}>
        <div className="time-budget">
          <p><Clock3 size={16} aria-hidden="true" /> <strong>{duration(used)} of {duration(budget)}</strong>{totalDays > 1 && ` · ${days.length} study ${days.length === 1 ? 'day' : 'days'}, up to ${duration(Math.max(...days.map((day) => day.minutes)))} a day`}<span>{plan.complete ? 'Target reachable' : 'Partial plan'}</span></p>
          <div className="time-track" aria-hidden="true">{stops.map((stop, index) => <motion.i key={index} className={stop.study ? '' : 'alt'} style={{ width: `${(stop.minutes / budget) * 100}%` }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + index * pace }} />)}</div>
          <div className="route-key" aria-hidden="true"><span><i /> Study</span><span><i className="alt" /> Revise</span></div>
        </div>
        <div className="route">
          <motion.div className="route-line" aria-hidden="true" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.3 + stops.length * pace, ease: 'linear' }} />
          <div className="route-end">Start</div>
          {days.map((day) => <div key={day.day}>
          {totalDays > 1 && <motion.h3 className="route-end route-day" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + day.stops[0].index * pace }}>{dayLabel(day.day, totalDays)} <span>{duration(day.minutes)}</span></motion.h3>}
          <ol>{day.stops.map((stop) => {
            const revise = !stop.study
            const Icon = revise ? RotateCcw : BookOpen
            const delay = 0.2 + stop.index * pace
            return <li key={stop.index} className={stop.index % 2 ? 'right' : ''}>
              <motion.span className={`route-node ${revise ? 'alt' : ''}`} aria-hidden="true" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay, type: 'spring', stiffness: 320, damping: 18 }}><Icon size={17} /></motion.span>
              <motion.div className="route-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.05, duration: 0.35 }}>
                <small>{revise ? 'Revise' : stop.sessions > 1 ? 'Study, then revise' : 'Study'} · {duration(stop.minutes)}</small>
                <strong>{stop.concept}</strong>
                <div><span>{duration(stop.end)} into {totalDays > 1 ? 'the day' : 'your session'}</span><Link className="inline-link" aria-label={`Practice ${stop.concept}`} to={`/app/quiz?${new URLSearchParams({ course: request.course_id, concept: stop.concept })}`}>Practice</Link></div>
              </motion.div>
            </li>
          })}</ol>
          </div>)}
          <motion.div className="route-end finish" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 + stops.length * pace }}><Flag size={15} aria-hidden="true" /> {plan.complete ? `${Math.round((plan.target_mastery ?? 0) * 100)}% target reached` : 'End of your study time'}</motion.div>
        </div>
        <p className="hint">{plan.complete ? `Covers ${plan.topics ?? stops.length} topics and reaches the target in the model.` : 'These steps fit your time but do not reach the full target. Allow more time to cover every topic.'}</p>
      </div> : <p className="hint" role="status">{plan.complete ? 'No additional study steps were needed for the selected target.' : plan.message}</p>}
      {plan.nodes_expanded != null && plan.path.length > 0 && <div className="algo-panel">
        <div><strong>How this route was found</strong><p className="hint">{plan.algorithm} checked {plan.nodes_expanded} possible study states.</p></div>
        {!other && <button type="button" className="button ghost" disabled={busy} onClick={compare}><GitCompareArrows size={16} aria-hidden="true" /> {busy ? 'Comparing…' : 'Compare A* and IDA*'}</button>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {other && <Comparison plans={request.algorithm === 'ida' ? [other, plan] : [plan, other]} />}
      </div>}
    </section>
  </MotionConfig>
}
