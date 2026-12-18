import { motion } from 'framer-motion'
import { ArrowRight, BookOpen, BrainCircuit, Clock3, Flame, Plus, TrendingUp } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { listStore } from '../services/localStore'

export default function Dashboard() {
  const [courses, setCourses] = useState<any[]>([])
  const [analytics, setAnalytics] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([listStore<any>('courses'), listStore<any>('mastery'), listStore<any>('attempts')]).then(([courseRows, mastery, attempts]) => {
      setCourses(courseRows)
      const average = mastery.length ? mastery.reduce((sum, row) => sum + (row.p_mastery || 0), 0) / mastery.length : 0
      setAnalytics({
        total_courses: courseRows.length,
        questions_attempted: attempts.length,
        average_mastery: average,
        concepts_mastered: mastery.filter((row) => row.p_mastery >= 0.8).length,
        concepts_requiring_revision: mastery.filter((row) => row.p_mastery < 0.55).length,
        learning_activity: mastery.slice(0, 8).map((row) => ({ day: row.concept, mastery: row.p_mastery })),
      })
    }).catch(() => setError('Could not load this browser\'s learning data'))
  }, [])
  const cards = [
    ['Total courses', analytics?.total_courses ?? courses.length, <BookOpen key="b" />],
    ['Questions attempted', analytics?.questions_attempted ?? 0, <Clock3 key="c" />],
    ['Average mastery', analytics ? `${Math.round(analytics.average_mastery * 100)}%` : '0%', <TrendingUp key="t" />],
    ['Concepts mastered', analytics?.concepts_mastered ?? 0, <BrainCircuit key="m" />],
  ]
  return (
    <div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Dashboard</p><h1>Welcome back <span>Ready to strengthen your knowledge?</span></h1></div><Link className="button primary" to="/app/courses"><Plus size={17} /> New course</Link></header>
      {error && <div className="form-error">{error}</div>}
      <section className="stat-grid">{cards.map(([label, value, icon], index) => <motion.article className="stat-card" key={String(label)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}>{String(label) === 'Total courses' ? null : null}<div className="stat-icon">{icon}</div><div><span>{String(label)}</span><strong>{String(value)}</strong></div></motion.article>)}</section>
      <section className="dashboard-grid">
        <article className="panel activity-panel"><div className="panel-heading"><div><span>Learning activity</span><strong>Mastery over time</strong></div><small>Real data</small></div><div className="chart-wrap">{analytics?.learning_activity?.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.learning_activity}><defs><linearGradient id="masteryFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#1f6b4a" stopOpacity={0.32}/><stop offset="95%" stopColor="#1f6b4a" stopOpacity={0}/></linearGradient></defs><XAxis dataKey="day" axisLine={false} tickLine={false} /><YAxis hide /><Tooltip /><Area type="monotone" dataKey="mastery" stroke="#1f6b4a" strokeWidth={3} fill="url(#masteryFill)" /></AreaChart></ResponsiveContainer> : <div className="empty-state"><strong>No activity yet</strong><p>Complete an adaptive quiz to begin tracking mastery.</p></div>}</div></article>
        <article className="panel streak-panel"><span className="panel-kicker">Current streak</span><div className="streak"><div><Flame size={28} /></div><strong>0 <small>days</small></strong></div><p>Start a quiz to begin building your learning streak.</p></article>
        <article className="panel courses-panel"><div className="panel-heading"><div><span>Recent courses</span><strong>Your study library</strong></div><Link to="/app/courses">View all <ArrowRight size={14} /></Link></div>{courses.length ? <div className="course-list">{courses.slice(0, 4).map((course) => <Link to="/app/courses" className="course-row" key={course.id}><span className="course-icon"><BookOpen size={18} /></span><span><strong>{course.name}</strong><small>{course.subject}</small></span><div className="progress-line"><i style={{ width: `${course.progress || 0}%` }} /></div></Link>)}</div> : <div className="empty-state"><BookOpen size={28} /><strong>No courses yet</strong><p>Create a course to organize your study materials.</p><Link className="button ghost" to="/app/courses">Create course</Link></div>}</article>
      </section>
    </div>
  )
}
