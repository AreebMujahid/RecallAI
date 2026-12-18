import { useEffect, useState } from 'react'
import { Check, FileText, UploadCloud } from 'lucide-react'
import api from '../services/api'

type Course = { id: string; name: string }

export default function Upload() {
  const [courses, setCourses] = useState<Course[]>([])
  const [courseId, setCourseId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { api.get('/courses').then(({ data }) => { setCourses(data); if (data[0]) setCourseId(data[0].id) }).catch(() => setError('Could not load courses')) }, [])
  const upload = async () => {
    if (!courseId || !file) return setError('Choose a course and a file')
    setError(''); setStatus('Uploading and extracting...')
    const form = new FormData(); form.append('file', file)
    try { await api.post(`/documents/upload?course_id=${courseId}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }); setStatus('Processing completed. Document text extracted successfully.') } catch (err: any) { setStatus(''); setError(err.response?.data?.detail || 'Upload failed') }
  }
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Upload Materials</p><h1>Build your knowledge base</h1></div></header><section className="panel upload-panel"><label>Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">Select a course</option>{courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}</select></label><label className="dropzone" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] || null) }}><UploadCloud size={34} /><strong>{file ? file.name : 'Drop a study document here'}</strong><span>PDF, PPTX, DOCX, or TXT · Maximum 25 MB</span><input type="file" accept=".pdf,.ppt,.pptx,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>{error && <div className="form-error">{error}</div>}{status && <div className="success-state"><Check size={18} />{status}</div>}<button className="button primary" onClick={upload}><FileText size={17} /> Upload and extract</button></section></div>
}
