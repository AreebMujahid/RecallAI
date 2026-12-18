import { Construction } from 'lucide-react'

export default function PlaceholderPage({ title }: { title: string }) {
  return <div className="dashboard-page"><header className="page-header"><div><p className="breadcrumb">{title}</p><h1>{title}</h1></div></header><div className="panel empty-state large"><Construction size={34} /><h2>Building this workspace</h2><p>This implementation surface is part of the phased RecallAI build.</p></div></div>
}
