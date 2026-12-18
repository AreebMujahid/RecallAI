import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { BarChart3, BrainCircuit, ClipboardCheck, GraduationCap, LayoutDashboard, Library, LogOut, Map, Moon, PanelLeft, Settings, Sun } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext'
import { useAuth } from '../../contexts/AuthContext'

const groups = [
  { label: 'Study', links: [
    ['/app', LayoutDashboard, 'Dashboard'],
    ['/app/courses', GraduationCap, 'Courses'],
    ['/app/quiz', ClipboardCheck, 'Quiz'],
    ['/app/questions', Library, 'Question bank'],
  ]},
  { label: 'Insight', links: [
    ['/app/map', Map, 'Knowledge map'],
    ['/app/planner', BrainCircuit, 'Study planner'],
    ['/app/revision', ClipboardCheck, 'Revision'],
    ['/app/analytics', BarChart3, 'Analytics'],
    ['/app/benchmark', BarChart3, 'Benchmarks'],
  ]},
] as const

export default function AppShell() {
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
      <div className="side-top">
        <NavLink className="brand" to="/app" aria-label="RecallAI home"><span className="brand-mark orb-mark" aria-hidden="true"><BrainCircuit size={18} /></span><span>RecallAI</span></NavLink>
      </div>
      <div className="content-toolbar">
        <button className="icon-button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}><PanelLeft size={16} /></button>
        <button className="button ghost" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
        </button>
      </div>
      <aside className="sidebar">
        <div className="side-scroll">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="nav-label">{group.label}</p>
              <nav>
                {group.links.map(([to, Icon, label]) => (
                  <NavLink key={to} to={to} end={to === '/app'} title={label} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <Icon size={17} /><span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
          <p className="nav-label">Account</p>
          <nav>
            <NavLink to="/app/settings" title="Settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings size={17} /><span>Settings</span></NavLink>
          </nav>
        </div>
        <div className="sidebar-footer">
          <button className="user-chip" onClick={logout}><span className="avatar">{user?.name?.[0] || 'U'}</span><span><strong>{user?.name}</strong><small>Sign out</small></span><LogOut size={15} /></button>
        </div>
      </aside>
      <main className="main-content"><Outlet /></main>
    </div>
  )
}
