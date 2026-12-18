import { useEffect, useState } from 'react'
import { Background, Controls, ReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { listStore } from '../services/localStore'

export default function KnowledgeMap() {
  const [courses, setCourses] = useState<any[]>([])
  const [courseId, setCourseId] = useState('')
  const [nodes, setNodes] = useState<any[]>([])
  const [edges, setEdges] = useState<any[]>([])
  useEffect(() => { listStore<any>('courses').then((data) => { setCourses(data); if (data[0]) setCourseId(data[0].id) }) }, [])
  useEffect(() => {
    if (!courseId) return
    listStore<any>('concepts').then((rows) => {
      const data = rows.filter((item) => item.course_id === courseId)
      setNodes(data.map((item: any, index: number) => ({
        id: item.id, position: { x: 80 + (index % 3) * 240, y: 40 + Math.floor(index / 3) * 150 },
        data: { label: `${item.name}\n${Math.round((item.mastery || 0) * 100)}%` },
        style: { width: 180, borderRadius: 12, border: '1px solid #1f6b4a', background: 'var(--surface)', color: 'var(--text)', fontSize: 12, whiteSpace: 'pre-wrap' },
      })))
      const byName = Object.fromEntries(data.map((item: any) => [item.name, item.id]))
      setEdges(data.flatMap((item: any) => (item.prerequisites || []).filter((name: string) => byName[name]).map((name: string) => ({ id: `${byName[name]}-${item.id}`, source: byName[name], target: item.id }))))
    }).catch(() => { setNodes([]); setEdges([]) })
  }, [courseId])
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Knowledge Map</p><h1>Concept dependencies</h1></div><label className="inline-select">Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)}>{courses.map((course) => <option value={course.id} key={course.id}>{course.name}</option>)}</select></label></header><section className="panel map-panel">{nodes.length ? <ReactFlow nodes={nodes} edges={edges} fitView><Background /><Controls /></ReactFlow> : <div className="empty-state"><h2>No concepts available</h2><p>Generate questions to map this course.</p></div>}</section></div>
}
