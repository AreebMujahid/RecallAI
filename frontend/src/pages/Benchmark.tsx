import { useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from '../services/api'

export default function Benchmark() {
  const [learning, setLearning] = useState<any>(null)
  const [search, setSearch] = useState<any>(null)
  const [profile, setProfile] = useState('strong')
  const [error, setError] = useState('')
  const runLearning = async () => { try { const { data } = await api.post('/benchmark/learning', { profile, questions: 20, seed: 42 }); setLearning(data) } catch (err: any) { setError(err.response?.data?.detail || 'Benchmark failed') } }
  const runSearch = async () => { try { const { data } = await api.post('/benchmark/search', { concepts: 4, minutes: 60, seed: 42 }); setSearch(data) } catch (err: any) { setError(err.response?.data?.detail || 'Benchmark failed') } }
  const download = async () => {
    const rows = learning ? [{ metric: 'bkt_mae', value: learning.bkt_mean_absolute_error }, { metric: 'accuracy_mae', value: learning.accuracy_mean_absolute_error }] : []
    const response = await api.post('/benchmark/export', { rows }, { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a'); link.href = url; link.download = 'benchmark.csv'; link.click()
  }
  const chart = learning ? [{ name: 'BKT error', value: learning.bkt_mean_absolute_error }, { name: 'Accuracy error', value: learning.accuracy_mean_absolute_error }] : []
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">Benchmark Lab</p><h1>Simulated comparisons</h1></div></header>
    {error && <div className="form-error">{error}</div>}
    <p>These results are simulated from a fixed local model with seed 42. They are not Gemini output and not a claim about real students.</p>
    <section className="panel quiz-setup"><label>Profile<select value={profile} onChange={(e) => setProfile(e.target.value)}>{['strong','weak','uneven','lucky','careless','forgetting','missing_prereq','limited_time'].map((item) => <option key={item}>{item}</option>)}</select></label><button className="button primary" onClick={runLearning}>Compare BKT and accuracy</button><button className="button ghost" onClick={runSearch}>Compare A* and IDA*</button><button className="button ghost" onClick={download}>Download CSV</button></section>
    {!!chart.length && <div className="chart-wrap"><ResponsiveContainer width="100%" height={240}><BarChart data={chart}><XAxis dataKey="name" /><YAxis /><Tooltip /><Bar dataKey="value" fill="#1f6b4a" /></BarChart></ResponsiveContainer></div>}
    {search && <section className="panel"><p>A* expanded {search.astar.nodes_expanded} nodes, cost {search.astar.path_cost}, complete {String(search.astar.complete)}.</p><p>IDA* expanded {search.ida_star.nodes_expanded} nodes, cost {search.ida_star.path_cost}, complete {String(search.ida_star.complete)}.</p></section>}
  </div>
}
