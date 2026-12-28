import { ArrowRight, BookOpen, CalendarDays, ClipboardCheck, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import api, { apiError } from '../services/api'
import { useAuth } from '../contexts/AuthContext'

type Course = { id: string; name: string; subject: string }
type Summary = { questions_attempted: number; concepts_mastered: number }
const actions = [
  { title: 'Courses', copy: 'Organize your subjects and upload study materials.', to: '/app/courses', Icon: BookOpen },
  { title: 'Practice quiz', copy: 'Test yourself on questions from your materials.', to: '/app/quiz', Icon: ClipboardCheck },
  { title: 'Study planner', copy: 'Decide what to study in the time you have.', to: '/app/planner', Icon: CalendarDays },
  { title: 'Revision', copy: 'Revisit topics you are most likely to forget.', to: '/app/revision', Icon: RotateCcw },
]

export default function Dashboard() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[] | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get<Course[]>('/courses').then(({ data }) => setCourses(data)).catch((err) => setError(apiError(err, 'Could not load courses.')))
    api.get<Summary>('/analytics/dashboard').then(({ data }) => setSummary(data)).catch(() => setSummary(null))
  }, [])
  const name = user?.name?.trim().split(/\s+/)[0]
  return (
    <div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Dashboard</p><h1>Welcome back{name ? `, ${name}` : ''}</h1><p className="hint">What would you like to study today?</p></div></header>
      <nav className="study-shortcuts" aria-label="Study shortcuts">
        {actions.map(({ title, copy, to, Icon }) => <Link key={to} to={to} className="panel study-shortcut">
          <span className="stat-icon"><Icon size={20} aria-hidden="true" /></span><div><strong>{title}</strong><span>{copy}</span></div><ArrowRight size={17} aria-hidden="true" />
        </Link>)}
      </nav>
      {summary && <p className="study-stats"><strong>{summary.questions_attempted}</strong> quiz responses <span aria-hidden="true">·</span> <strong>{summary.concepts_mastered}</strong> topics mastered</p>}
      <section className="panel courses-panel dashboard-library">
        <div className="panel-heading"><h2>Your study library</h2><Link to="/app/courses">View all <ArrowRight size={14} aria-hidden="true" /></Link></div>
        {error ? <p className="form-error" role="alert">{error}</p> : !courses ? <p role="status">Loading courses…</p> : courses.length ? (
          <div className="course-list">{courses.slice(0, 4).map((course) => <Link to={`/app/courses?${new URLSearchParams({ course: course.id })}`} className="course-row" key={course.id}><span className="course-icon"><BookOpen size={18} aria-hidden="true" /></span><span><strong>{course.name}</strong><small>{course.subject}</small></span><ArrowRight size={16} aria-hidden="true" /></Link>)}</div>
        ) : <div className="empty-state"><BookOpen size={26} aria-hidden="true" /><strong>No courses yet</strong><p>Create a course to organize your study materials.</p><Link className="button ghost" to="/app/courses">Open courses</Link></div>}
      </section>
    </div>
  )
}
