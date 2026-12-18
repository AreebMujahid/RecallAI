import { useEffect, useState } from 'react'
import api from '../services/api'
import { listStore } from '../services/localStore'

export default function RevisionPlanner() {
  const [items, setItems] = useState<any[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    listStore<any>('mastery').then((rows) => api.post('/revision', { mastery: rows })).then((response) => setItems(response?.data || [])).catch(() => setError('Could not load revision'))
  }, [])
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Revision</p><h1>Forgetting risk</h1></div></header>{error && <div className="form-error">{error}</div>}{items.length ? <div className="revision-list">{items.map((item) => <article className="panel revision-card" key={item.concept}><div className="revision-copy"><small>Priority {Math.round(item.priority * 100)}%</small><h2>{item.concept}</h2><p>Estimated retention {Math.round(item.retention * 100)}% after {Math.round(item.hours_since_review)} hours.</p></div><div className="revision-values"><div><small>Mastery</small><strong>{Math.round(item.p_mastery * 100)}%</strong></div></div></article>)}</div> : <div className="panel empty-state">Answer a quiz to start retention tracking.</div>}</div>
}
