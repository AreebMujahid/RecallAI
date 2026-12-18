import { useEffect, useState } from 'react'
import { listStore, putStore } from '../services/localStore'

export default function QuestionBank() {
  const [courses, setCourses] = useState<any[]>([])
  const [courseId, setCourseId] = useState('')
  const [questions, setQuestions] = useState<any[]>([])
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [error, setError] = useState('')
  const load = async (id: string) => {
    const [questions, attempts] = await Promise.all([listStore<any>('questions'), listStore<any>('attempts')])
    setQuestions(questions.filter((item) => item.course_id === id).map((item) => ({ ...item, attempts: attempts.filter((attempt) => attempt.question_id === item.id) })))
  }
  useEffect(() => { listStore<any>('courses').then((data) => { setCourses(data); if (data[0]) { setCourseId(data[0].id); load(data[0].id) } }).catch(() => setError('Could not load questions')) }, [])
  const visible = questions.filter((item) => (!query || `${item.question} ${item.concept}`.toLowerCase().includes(query.toLowerCase())) && (!type || item.type === type))
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Question Bank</p><h1>Saved questions</h1></div><label className="inline-select">Course<select value={courseId} onChange={(e) => { setCourseId(e.target.value); load(e.target.value) }}>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label></header>
    {error && <div className="form-error">{error}</div>}
    <div className="course-toolbar"><label className="search-box"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" /></label><select value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{[...new Set(questions.map((item) => item.type))].map((item) => <option key={item}>{item}</option>)}</select></div>
    <div className="question-list">{visible.map((item, index) => <article className="panel question-card" key={item.id}><header><span>{index + 1}</span><div><small>{item.concept}</small><strong>{item.type} · {item.difficulty}</strong></div></header><h2>{item.question}</h2><p>{item.explanation}</p><p>Attempts: {item.attempts?.length || 0}{item.report ? ` · Reported: ${item.report}` : ''}</p><button className="button ghost" onClick={() => putStore('questions', { ...item, report: 'Marked unclear' }).then(() => load(courseId))}>Report</button></article>)}{!visible.length && <div className="panel empty-state">No questions yet. Start a quiz to generate them from your files.</div>}</div>
  </div>
}
