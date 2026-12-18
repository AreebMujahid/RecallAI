import { useEffect, useState } from 'react'
import { exportLearningData, importLearningData, storageUsage } from '../services/localStore'

export default function Settings() {
  const [usage, setUsage] = useState({ used: 0, quota: 0 })
  const [message, setMessage] = useState('')
  useEffect(() => { storageUsage().then(setUsage) }, [message])
  const download = async () => {
    const data = await exportLearningData()
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'recallai-backup.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  const upload = async (file: File | null) => {
    if (!file) return
    if (file.size > 20 * 1024 * 1024) return setMessage('Backup files must be 20 MB or smaller.')
    const data = JSON.parse(await file.text())
    await importLearningData(data)
    setMessage('Backup imported into this browser.')
  }
  const percent = usage.quota ? Math.round((usage.used / usage.quota) * 100) : 0
  return (
    <div className="dashboard-page">
      <header className="page-header"><div><p className="breadcrumb">Settings</p><h1>This browser</h1></div></header>
      <section className="panel quiz-setup">
        <p>Courses, files, questions, and mastery stay in IndexedDB on this device. Theme is the only value kept in local storage.</p>
        <p>Browser storage used: {percent}% of the available quota. Files are limited to 25 MB each.</p>
        <button className="button primary" onClick={download}>Export learning data</button>
        <label>Import a backup<input type="file" accept="application/json" onChange={(event) => upload(event.target.files?.[0] || null)} /></label>
        {message && <p>{message}</p>}
      </section>
    </div>
  )
}
