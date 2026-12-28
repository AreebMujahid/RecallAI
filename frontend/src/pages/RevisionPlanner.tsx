import { useEffect, useState } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import api, { apiError } from '../services/api'

type Topic = { course_id: string; concept: string; p_mastery: number; retention: number; priority: number }
type Queue = { topics: Topic[]; courses: { id: string; name: string }[] }
const percent = (value: number) => `${Math.round(value * 100)}%`

export default function RevisionPlanner() {
  const [queue, setQueue] = useState<Queue | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api.get<Topic[]>('/revision'), api.get<Queue['courses']>('/courses')])
      .then(([topics, courses]) => setQueue({ topics: topics.data, courses: courses.data }))
      .catch((err) => setError(apiError(err, 'Could not load your revision queue.')))
  }, [])
  const byCourse = new Map<string, Topic[]>()
  for (const topic of queue?.topics ?? []) {
    const topics = byCourse.get(topic.course_id)
    if (topics) topics.push(topic)
    else byCourse.set(topic.course_id, [topic])
  }
  const courseNames = new Map(queue?.courses.map((course) => [course.id, course.name]))
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="breadcrumb">Study</p><h1>What to revise</h1><p className="hint">Start with the topics you’re most likely to forget.</p></div></header>
    {error ? <div className="form-error" role="alert">{error}</div> : !queue ? <p role="status">Loading revision topics…</p> : !byCourse.size ? (
      <div className="panel empty-state large"><RotateCcw size={28} aria-hidden="true" /><h2>No topics to revise yet</h2><p>Answer quiz questions to build your revision queue.</p><Link className="button primary" to="/app/quiz">Set up a quiz</Link></div>
    ) : <div className="review-queue">
      {Array.from(byCourse, ([id, topics]) => <section key={id} className="review-group">
        <h2>{courseNames.get(id) ?? 'Course'}</h2>
        <ul className="review-topics">{topics.map((topic) => <li className="panel review-topic" key={topic.concept}>
          <div className="review-name"><RotateCcw size={18} aria-hidden="true" /><h3>{topic.concept}</h3></div>
          <dl className="review-metrics">
            <div><dt>Priority</dt><dd>{percent(topic.priority)}</dd></div>
            <div><dt>Mastery</dt><dd>{percent(topic.p_mastery)}</dd></div>
            <div><dt>Est. retention</dt><dd>{percent(topic.retention)}</dd></div>
          </dl>
          <Link className="button ghost review-action" aria-label={`Practice ${topic.concept}`} to={`/app/quiz?${new URLSearchParams({ course: id, concept: topic.concept })}`}>Practice topic <ArrowRight size={16} aria-hidden="true" /></Link>
        </li>)}</ul>
      </section>)}
    </div>}
  </div>
}
