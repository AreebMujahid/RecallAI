import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, BookOpen, FileText, Plus, Search, Sparkles } from 'lucide-react'
import api, { apiError } from '../services/api'
import DocumentPicker from '../components/common/DocumentPicker'
import { validateDocument } from '../services/documents'

type Course = { id: string; name: string; description: string; subject: string; progress: number; concept_count: number }
type Doc = { id: string; filename: string }

export default function Courses() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const selectedId = params.get('course')
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', subject: 'General' })
  const [creating, setCreating] = useState(false)
  const [search, setSearch] = useState('')
  const selected = courses.find((course) => course.id === selectedId)
  const visibleCourses = courses.filter((course) => `${course.name} ${course.subject} ${course.description}`.toLowerCase().includes(search.trim().toLowerCase()))

  useEffect(() => {
    let active = true
    api.get<Course[]>('/courses').then(({ data }) => { if (active) setCourses(data) })
      .catch((err) => { if (active) setError(apiError(err, 'Could not load courses.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (creating) return
    setCreating(true)
    setError('')
    try {
      const { data } = await api.post<Course>('/courses', form)
      setOpen(false)
      setForm({ name: '', description: '', subject: 'General' })
      setSearch('')
      setCourses((items) => [...items, data].sort((a, b) => a.name.localeCompare(b.name)))
      navigate(`/app/courses?${new URLSearchParams({ course: data.id })}`)
    } catch (err) {
      setError(apiError(err, 'Could not create course.'))
    } finally {
      setCreating(false)
    }
  }

  if (selected) return <CourseWorkspace key={selected.id} course={selected} onUploaded={(count) => {
    setCourses((items) => items.map((course) => course.id === selected.id ? { ...course, concept_count: count } : course))
  }} />

  return (
    <div className="dashboard-page">
      <header className="page-header">
        <div>
          <p className="breadcrumb">My Courses</p>
          <h1>Study library</h1>
        </div>
        <button className="button primary" disabled={loading} onClick={() => { setError(''); setOpen(true) }}><Plus size={17} /> New course</button>
      </header>
      {error && !open && <div className="form-error" role="alert">{error}</div>}
      {selectedId && !loading && !error && <p className="notice" role="status">That course is not available. Choose a course below.</p>}
      <div className="course-toolbar"><label className="search-box"><Search size={17} aria-hidden="true" /><input aria-label="Search courses" placeholder="Search courses" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
      {loading ? <div className="empty-state" role="status">Loading courses…</div> : visibleCourses.length ? (
        <div className="course-grid">
          {visibleCourses.map((course) => (
            <Link className="course-card course-card-button" key={course.id} to={`/app/courses?${new URLSearchParams({ course: course.id })}`}>
              <div className="course-cover"><BookOpen size={26} /></div>
              <div className="course-card-body">
                <span>{course.subject}</span>
                <h2>{course.name}</h2>
                <p>{course.description || 'No description yet.'}</p>
                <div className="course-meta"><small>{course.concept_count || 0} concepts</small><strong>{course.progress || 0}%</strong></div>
                <div className="progress-line"><i style={{ width: `${course.progress || 0}%` }} /></div>
              </div>
            </Link>
          ))}
        </div>
      ) : courses.length ? <div className="panel empty-state">No courses match your search.</div> : !error && (
        <div className="panel empty-state large"><BookOpen size={34} /><h2>No courses yet</h2><p>Organize a subject, upload materials, and begin adaptive study.</p><button className="button primary" onClick={() => setOpen(true)}>Create your first course</button></div>
      )}
      {open && (
        <div className="modal-backdrop" onMouseDown={() => { if (!creating) setOpen(false) }}>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>Create a course</h2>
            <form onSubmit={create} className="auth-form">
              {error && <div className="form-error" role="alert">{error}</div>}
              <label>Course name<input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Bayesian Statistics" /></label>
              <label>Subject<input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
              <label>Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What will you study?" /></label>
              <div className="modal-actions"><button type="button" className="button ghost" disabled={creating} onClick={() => { setOpen(false); setError('') }}>Cancel</button><button className="button primary" disabled={creating}>{creating ? 'Creating…' : 'Create course'}</button></div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}

function CourseWorkspace({ course, onUploaded }: { course: Course; onUploaded: (concepts: number) => void }) {
  const [docs, setDocs] = useState<Doc[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [docsLoading, setDocsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  useEffect(() => {
    let active = true
    api.get<Doc[]>(`/documents/course/${course.id}`).then(({ data }) => { if (active) setDocs(data) })
      .catch((err) => { if (active) setLoadError(apiError(err, 'Could not load the existing files for this course.')) })
      .finally(() => { if (active) setDocsLoading(false) })
    return () => { active = false }
  }, [course.id])
  const selectDocument = (next: File) => {
    const problem = validateDocument(next)
    setError(problem)
    setStatus('')
    setFile(problem ? null : next)
  }
  const upload = async () => {
    if (!file || busy) return
    setError('')
    setStatus('')
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    try {
      const { data } = await api.post<Doc & { concepts: number }>('/documents/upload', body, { params: { course_id: course.id } })
      setDocs((items) => [...items, data])
      onUploaded(data.concepts)
      setFile(null)
      setStatus(`${data.filename} is ready to use in a quiz.`)
    } catch (err) {
      setError(apiError(err, 'Could not upload the file. Try again.'))
    } finally { setBusy(false) }
  }
  return <div className="dashboard-page">
    <header className="page-header">
      <div><p className="breadcrumb">My courses</p><h1>{course.name}</h1><p className="hint">{course.description || course.subject}</p></div>
      <Link className="button ghost" to="/app/courses"><ArrowLeft size={17} aria-hidden="true" /> All courses</Link>
    </header>
    <section className="course-workspace workspace-grid">
      <article className="panel upload-panel">
        <h2>Study materials</h2>
        <DocumentPicker file={file} disabled={busy || docsLoading} onSelect={selectDocument} />
        {file && <button className="button primary" disabled={busy} onClick={upload}>{busy ? 'Uploading and extracting…' : 'Add to course'}</button>}
        {busy && <p className="hint" role="status">Reading text from the file…</p>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {loadError && <p className="notice" role="status">{loadError}</p>}
        {status && <div className="success-state" role="status">{status}</div>}
        {docsLoading && <p className="hint" role="status">Loading study materials…</p>}
        {!!docs.length && <ul className="file-list">{docs.map((doc) => <li key={doc.id}><FileText size={16} aria-hidden="true" />{doc.filename}</li>)}</ul>}
      </article>
      <article className="panel generate-panel">
        <Sparkles size={28} aria-hidden="true" /><h2>Practice this course</h2>
        <p>Generate a quiz from the materials you’ve added.</p>
        {docs.length > 0 || loadError ? <Link className="button primary" to={`/app/quiz?${new URLSearchParams({ course: course.id })}`}>Set up quiz</Link> : !docsLoading && <p className="hint">Add at least one file first.</p>}
      </article>
    </section>
  </div>
}
