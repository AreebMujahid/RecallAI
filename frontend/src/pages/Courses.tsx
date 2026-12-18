import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, BookOpen, FileText, Plus, Search, Sparkles, UploadCloud } from 'lucide-react'
import api from '../services/api'
import { listStore, putStore, newId, MAX_UPLOAD_BYTES } from '../services/localStore'

type Course = { id: string; name: string; description: string; subject: string; progress: number; concept_count: number }
type Doc = { id: string; filename: string }

export default function Courses() {
  const navigate = useNavigate()
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', subject: 'General' })
  const [selected, setSelected] = useState<Course | null>(null)
  const [docs, setDocs] = useState<Doc[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState('')

  const load = () => {
    setLoading(true)
    listStore<Course>('courses').then(setCourses).catch(() => setError('Could not load courses')).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const openCourse = async (course: Course) => {
    setSelected(course)
    setError('')
    setFile(null)
    setBusy('')
    try {
      const all = await listStore<Doc & { course_id: string }>('documents')
      setDocs(all.filter((item) => item.course_id === course.id))
    } catch {
      setDocs([])
      setError('Could not load files for this course')
    }
  }

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      await putStore('courses', { id: newId('course_'), ...form, progress: 0, concept_count: 0 })
      setOpen(false)
      setForm({ name: '', description: '', subject: 'General' })
      load()
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not create course')
    }
  }

  const upload = async () => {
    if (!selected || !file) return setError('Choose a file to upload')
    if (file.size > MAX_UPLOAD_BYTES) return setError('File exceeds the 25 MB limit')
    setError('')
    setBusy('Uploading and extracting text...')
    const body = new FormData()
    body.append('file', file)
    try {
      const { data } = await api.post('/documents/extract', body, { headers: { 'Content-Type': 'multipart/form-data' } })
      const document = { id: newId('doc_'), course_id: selected.id, filename: data.filename, text: data.text, chunks: data.chunks }
      await putStore('documents', document)
      const all = await listStore<Doc & { course_id: string; text?: string; chunks?: unknown[] }>('documents')
      const mine = all.filter((item) => item.course_id === selected.id)
      const { data: concepts } = await api.post('/concepts/organize', { documents: mine })
      for (const concept of concepts) await putStore('concepts', { ...concept, course_id: selected.id })
      await putStore('courses', { ...selected, concept_count: concepts.length })
      setDocs(mine)
      setSelected({ ...selected, concept_count: concepts.length })
      setFile(null)
      setBusy('')
    } catch (err: any) {
      setBusy('')
      setError(err.response?.data?.detail || 'Upload failed')
    }
  }

  return (
    <div className="dashboard-page">
      <header className="page-header">
        <div>
          <p className="breadcrumb">{selected ? 'My Courses' : 'My Courses'}</p>
          <h1>{selected ? selected.name : 'Study library'}</h1>
        </div>
        {selected ? (
          <button className="button ghost" onClick={() => { setSelected(null); setError(''); setBusy('') }}><ArrowLeft size={17} /> All courses</button>
        ) : (
          <button className="button primary" onClick={() => setOpen(true)}><Plus size={17} /> New course</button>
        )}
      </header>
      {error && <div className="form-error">{error}</div>}
      {!selected && (
        <>
          <div className="course-toolbar"><label className="search-box"><Search size={17} /><input placeholder="Search courses" /></label></div>
          {loading ? <div className="empty-state">Loading courses...</div> : courses.length ? (
            <div className="course-grid">
              {courses.map((course) => (
                <button className="course-card course-card-button" key={course.id} onClick={() => openCourse(course)}>
                  <div className="course-cover"><BookOpen size={26} /></div>
                  <div className="course-card-body">
                    <span>{course.subject}</span>
                    <h2>{course.name}</h2>
                    <p>{course.description || 'No description yet.'}</p>
                    <div className="course-meta"><small>{course.concept_count || 0} concepts</small><strong>{course.progress || 0}%</strong></div>
                    <div className="progress-line"><i style={{ width: `${course.progress || 0}%` }} /></div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="panel empty-state large"><BookOpen size={34} /><h2>No courses yet</h2><p>Organize a subject, upload materials, and begin adaptive study.</p><button className="button primary" onClick={() => setOpen(true)}>Create your first course</button></div>
          )}
        </>
      )}
      {selected && (
        <section className="course-workspace">
          <p className="workspace-lead">{selected.description || selected.subject}</p>
          <div className="workspace-grid">
            <article className="panel upload-panel">
              <h2>Upload files</h2>
              <label className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] || null) }}>
                <UploadCloud size={34} />
                <strong>{file ? file.name : 'Drop a study document here'}</strong>
                <span>PDF, PPTX, DOCX, or TXT · Maximum 25 MB</span>
                <input type="file" accept=".pdf,.ppt,.pptx,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </label>
              <button className="button primary" disabled={!!busy} onClick={upload}><FileText size={17} /> Upload and extract</button>
              {docs.length > 0 && <ul className="file-list">{docs.map((doc) => <li key={doc.id}><FileText size={16} />{doc.filename}</li>)}</ul>}
            </article>
            <article className="panel generate-panel">
              <Sparkles size={28} />
              <h2>Generate questions</h2>
              <p>Questions are generated when you start a quiz, from the files already uploaded. Progress and the question bank stay in place when you add more files.</p>
              <button className="button primary" disabled={docs.length === 0} onClick={() => navigate(`/app/quiz?course=${selected.id}`)}>Start adaptive quiz</button>
              {docs.length === 0 && <p className="hint">Upload at least one file first.</p>}
            </article>
          </div>
          {busy && <div className="success-state">{busy}</div>}
        </section>
      )}
      {open && (
        <div className="modal-backdrop" onMouseDown={() => setOpen(false)}>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <h2>Create a course</h2>
            <form onSubmit={create} className="auth-form">
              <label>Course name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Bayesian Statistics" /></label>
              <label>Subject<input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label>
              <label>Description<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What will you study?" /></label>
              <div className="modal-actions"><button type="button" className="button ghost" onClick={() => setOpen(false)}>Cancel</button><button className="button primary">Create course</button></div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}
