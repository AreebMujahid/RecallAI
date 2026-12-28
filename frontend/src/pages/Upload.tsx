import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DocumentPicker from '../components/common/DocumentPicker'
import api, { apiError } from '../services/api'
import { validateDocument } from '../services/documents'

type Course = { id: string; name: string }

export default function Upload() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    api.get<Course[]>('/courses').then(({ data }) => {
      setCourses(data)
      setCourseId(data[0]?.id ?? '')
    }).catch(() => setError('Could not load courses')).finally(() => setLoading(false))
  }, [])
  const upload = async () => {
    if (!courseId || !file || busy) return
    setError('')
    setStatus('')
    setBusy(true)
    const form = new FormData()
    form.append('file', file)
    try {
      const { data } = await api.post<{ filename: string }>('/documents/upload', form, { params: { course_id: courseId } })
      setStatus(`${data.filename} is ready to use in a quiz.`)
      setFile(null)
    } catch (err) {
      setError(apiError(err, 'Could not upload the file. Try again.'))
    } finally {
      setBusy(false)
    }
  }
  return <div className="dashboard-page">
    <header className="page-header"><div><p className="breadcrumb">Courses</p><h1>Add study materials</h1></div></header>
    <section className="panel upload-panel">
      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? <p role="status">Loading courses…</p> : courses.length ? <>
        <label className="upload-course">Course<select value={courseId} disabled={busy} onChange={(event) => {
          setCourseId(event.target.value)
          setFile(null)
          setError('')
          setStatus('')
        }}>{courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}</select></label>
        <DocumentPicker file={file} disabled={busy} onSelect={(next) => {
          const issue = validateDocument(next)
          setError(issue)
          setStatus('')
          setFile(issue ? null : next)
        }} />
        {file && <button className="button primary" disabled={busy} onClick={upload}>{busy ? 'Uploading and extracting…' : 'Add to course'}</button>}
        {busy && <p className="hint" role="status">Reading text from the file…</p>}
        {status && <div className="success-state" role="status">{status}</div>}
        {status && <Link className="button ghost" to={`/app/quiz?course=${courseId}`}>Set up quiz</Link>}
      </> : !error && <Link className="button primary" to="/app/courses">Create a course first</Link>}
    </section>
  </div>
}
