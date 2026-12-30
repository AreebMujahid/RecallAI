import { ArrowRight, BookOpen, CalendarDays, ClipboardCheck, RotateCcw } from 'lucide-react'
import { motion, MotionConfig } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import MasteryRing from '../components/common/MasteryRing'
import api, { apiError } from '../services/api'
import { useAuth } from '../contexts/AuthContext'

type Course = { id: string; name: string; subject: string }
type Topic = { course_id: string; concept: string; p_mastery: number; retention: number; priority: number; total: number }
const actions = [
  { title: 'Courses', copy: 'Upload study materials', to: '/app/courses', Icon: BookOpen },
  { title: 'Practice quiz', copy: 'Test what you know', to: '/app/quiz', Icon: ClipboardCheck },
  { title: 'Study planner', copy: 'Plan the time you have', to: '/app/planner', Icon: CalendarDays },
  { title: 'Revision', copy: 'Revisit fading topics', to: '/app/revision', Icon: RotateCcw },
]
const percent = (value: number) => `${Math.round(value * 100)}%`
const practice = (topic: Topic) => `/app/quiz?${new URLSearchParams({ course: topic.course_id, concept: topic.concept })}`

function NextStep({ topic, courses, selected }: { topic?: Topic; courses: Course[]; selected?: Course }) {
  if (!topic) {
    const start = courses.length
      ? { title: selected ? `Take your first ${selected.name} quiz` : 'Take your first quiz', copy: 'Your answers show RecallAI what you know and what to study next.', to: selected ? `/app/quiz?${new URLSearchParams({ course: selected.id })}` : '/app/quiz', action: 'Set up a quiz' }
      : { title: 'Create your first course', copy: 'Add your lecture notes and turn them into practice questions.', to: '/app/courses', action: 'Open courses' }
    return <div className="next-step"><p className="breadcrumb">Start here</p><h2>{start.title}</h2><p className="hint">{start.copy}</p><div className="study-actions"><Link className="button primary" to={start.to}>{start.action} <ArrowRight size={16} aria-hidden="true" /></Link></div></div>
  }
  const course = courses.find((item) => item.id === topic.course_id)?.name
  // Same weights the revision priority uses, so the reason matches the ranking.
  const weak = 0.45 * (1 - topic.p_mastery) >= 0.55 * (1 - topic.retention)
  return <div className="next-step">
    <p className="breadcrumb">Study this next{course ? ` · ${course}` : ''}</p>
    <h2>{topic.concept}</h2>
    <p className="hint">{weak ? 'Your answers show this topic still needs work.' : 'It has been a while, so you may be starting to forget this.'}</p>
    <ul className="next-tags"><li>Mastery <strong>{percent(topic.p_mastery)}</strong></li><li>Est. retention <strong>{percent(topic.retention)}</strong></li><li>Priority <strong>{percent(topic.priority)}</strong></li></ul>
    <div className="study-actions"><Link className="button primary" to={practice(topic)}>Practice now <ArrowRight size={16} aria-hidden="true" /></Link><Link className="button ghost" to="/app/revision">See all revision</Link></div>
  </div>
}

export default function Dashboard() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [progress, setProgress] = useState<Topic[] | null>(null)
  const [error, setError] = useState('')
  const [progressError, setProgressError] = useState('')
  useEffect(() => {
    api.get<Course[]>('/courses').then(({ data }) => setCourses(data)).catch((err) => setError(apiError(err, 'Could not load courses.')))
    api.get<Topic[]>('/revision').then(({ data }) => setProgress(data)).catch((err) => setProgressError(apiError(err, 'Could not load your progress.')))
  }, [])
  const name = user?.name?.trim().split(/\s+/)[0]
  const selected = courses?.find((course) => course.id === params.get('course'))
  const topics = (progress ?? []).filter((topic) => !selected || topic.course_id === selected.id)
  const average = topics.length ? topics.reduce((sum, topic) => sum + topic.p_mastery, 0) / topics.length : 0
  const weakest = [...topics].sort((a, b) => a.p_mastery - b.p_mastery).slice(0, 5)
  const stats = [
    ['Graded answers', topics.reduce((sum, topic) => sum + topic.total, 0)],
    ['Topics practiced', topics.length],
    ['Topics mastered', topics.filter((topic) => topic.p_mastery >= 0.8).length],
    ['Need more work', topics.filter((topic) => topic.p_mastery < 0.55).length],
  ]
  return (
    <MotionConfig reducedMotion="user"><div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Dashboard</p><h1>Welcome back{name ? `, ${name}` : ''}</h1></div>
        {!!courses?.length && <label className="inline-select">Course<select value={selected?.id ?? ''} onChange={(e) => setParams(e.target.value ? { course: e.target.value } : {}, { replace: true })}><option value="">All courses</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label>}
      </header>
      {progressError ? <p className="form-error" role="alert">{progressError}</p> : !progress || (!courses && !error) ? <p className="panel dashboard-hero" role="status">Loading your progress…</p> : <>
        <section className="panel dashboard-hero" aria-label="Your progress">
          <MasteryRing value={average} label="Average mastery" />
          <motion.div key={selected?.id ?? 'all'} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}><NextStep topic={topics[0]} courses={courses ?? []} selected={selected} /></motion.div>
        </section>
        <dl className="dashboard-stats">{stats.map(([label, value]) => <div className="panel" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </>}
      <nav className="study-shortcuts" aria-label="Study shortcuts">
        {actions.map(({ title, copy, to, Icon }) => <Link key={to} to={to} className="panel study-shortcut">
          <span className="stat-icon"><Icon size={20} aria-hidden="true" /></span><div><strong>{title}</strong><span>{copy}</span></div>
        </Link>)}
      </nav>
      <div className="dashboard-columns">
        {!!weakest.length && <section className="panel weak-topics">
          <h2>Weakest topics{selected ? ` in ${selected.name}` : ''}</h2>
          <ul>{weakest.map((topic, index) => <li key={`${topic.course_id}-${topic.concept}`}><Link to={practice(topic)} aria-label={`Practice ${topic.concept}, mastery ${percent(topic.p_mastery)}`}>
            <span>{topic.concept}<strong>{percent(topic.p_mastery)}</strong></span>
            <div className="meter"><motion.i className={topic.p_mastery < 0.55 ? 'alt' : ''} initial={{ scaleX: 0 }} animate={{ scaleX: topic.p_mastery }} transition={{ delay: 0.2 + index * 0.08, duration: 0.7, ease: 'easeOut' }} /></div>
          </Link></li>)}</ul>
        </section>}
        <section className="panel courses-panel dashboard-library">
          <div className="panel-heading"><h2>Your study library</h2><Link to="/app/courses">View all <ArrowRight size={14} aria-hidden="true" /></Link></div>
          {error ? <p className="form-error" role="alert">{error}</p> : !courses ? <p role="status">Loading courses…</p> : courses.length ? (
            <div className="course-list">{courses.slice(0, 4).map((course) => <Link to={`/app/courses?${new URLSearchParams({ course: course.id })}`} className="course-row" key={course.id}><span className="course-icon"><BookOpen size={18} aria-hidden="true" /></span><span><strong>{course.name}</strong><small>{course.subject}</small></span><ArrowRight size={16} aria-hidden="true" /></Link>)}</div>
          ) : <div className="empty-state"><BookOpen size={26} aria-hidden="true" /><strong>No courses yet</strong><p>Create a course to organize your study materials.</p><Link className="button ghost" to="/app/courses">Open courses</Link></div>}
        </section>
      </div>
    </div></MotionConfig>
  )
}
