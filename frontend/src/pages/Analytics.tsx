import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { listStore } from '../services/localStore'

export default function Analytics() {
  const [data, setData] = useState<any>(null)
  useEffect(() => {
    Promise.all([listStore<any>('mastery'), listStore<any>('attempts')]).then(([mastery, attempts]) => {
      const average = mastery.length ? mastery.reduce((sum, row) => sum + (row.p_mastery || 0), 0) / mastery.length : 0
      setData({
        average_mastery: average,
        questions_attempted: attempts.length,
        concepts_mastered: mastery.filter((row) => row.p_mastery >= 0.8).length,
        concepts_requiring_revision: mastery.filter((row) => row.p_mastery < 0.55).length,
        learning_activity: mastery.slice(0, 8).map((row) => ({ day: row.concept, mastery: row.p_mastery })),
      })
    }).catch(() => setData(null))
  }, [])
  const activity = data?.learning_activity?.length ? data.learning_activity : [{ day: 'Mon', mastery: 0 }, { day: 'Tue', mastery: 0 }, { day: 'Wed', mastery: 0 }]
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Learning Analytics</p><h1>Performance overview</h1></div></header><section className="stat-grid"><article className="stat-card"><div><span>Average mastery</span><strong>{data ? `${Math.round(data.average_mastery * 100)}%` : '—'}</strong></div></article><article className="stat-card"><div><span>Questions attempted</span><strong>{data?.questions_attempted || 0}</strong></div></article><article className="stat-card"><div><span>Concepts mastered</span><strong>{data?.concepts_mastered || 0}</strong></div></article><article className="stat-card"><div><span>Need revision</span><strong>{data?.concepts_requiring_revision || 0}</strong></div></article></section><section className="dashboard-grid"><article className="panel activity-panel"><div className="panel-heading"><div><span>Mastery trend</span><strong>Real quiz performance</strong></div></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={activity}><XAxis dataKey="day" axisLine={false} tickLine={false} /><YAxis /><Tooltip /><Area type="monotone" dataKey="mastery" stroke="#1f6b4a" fill="#1f6b4a" fillOpacity={0.16} /></AreaChart></ResponsiveContainer></div></article><article className="panel activity-panel"><div className="panel-heading"><div><span>Concept distribution</span><strong>Current knowledge state</strong></div></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={[{ name: 'Mastered', value: data?.concepts_mastered || 0 }, { name: 'Revision', value: data?.concepts_requiring_revision || 0 }]}><XAxis dataKey="name" axisLine={false} tickLine={false} /><YAxis /><Tooltip /><Bar dataKey="value" fill="#1f6b4a" radius={[6,6,0,0]} /></BarChart></ResponsiveContainer></div></article></section></div>
}
