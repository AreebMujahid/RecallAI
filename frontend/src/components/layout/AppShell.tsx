import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { BrainCircuit, ClipboardCheck, FlaskConical, GraduationCap, LayoutDashboard, Library, LogOut, Moon, PanelLeft, RotateCcw, Settings, Sun } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext'
import { useAuth } from '../../contexts/AuthContext'

const groups = [
  { label: 'Study', links: [
    ['/app', LayoutDashboard, 'Dashboard'],
    ['/app/courses', GraduationCap, 'Courses'],
    ['/app/quiz', ClipboardCheck, 'Quiz'],
    ['/app/planner', BrainCircuit, 'Study planner'],
    ['/app/revision', RotateCcw, 'Revision'],
    ['/app/questions', Library, 'Question bank'],
  ]},
  { label: 'Lab', links: [
    ['/app/benchmark', FlaskConical, 'Benchmarks'],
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
        <button className="icon-button sidebar-toggle" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="app-navigation"><PanelLeft size={16} /></button>
        <button className="button ghost" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
        </button>
      </div>
      <aside className="sidebar" id="app-navigation">
        <div className="side-scroll">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="nav-label">{group.label}</p>
              <nav aria-label={group.label}>
                {group.links.map(([to, Icon, label]) => (
                  <NavLink key={to} to={to} end={to === '/app'} title={label} aria-label={label} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <Icon size={17} aria-hidden="true" /><span>{to === '/app/planner' ? <><span className="nav-full">Study planner</span><span className="nav-short">Planner</span></> : label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
          <p className="nav-label">Account</p>
          <nav aria-label="Account">
            <NavLink to="/app/settings" title="Settings" aria-label="Settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings size={17} /><span>Settings</span></NavLink>
          </nav>
        </div>
        <div className="sidebar-footer">
          <button className="user-chip" onClick={logout} aria-label="Sign out"><span className="avatar">{user?.name?.[0] || 'U'}</span><span><strong>{user?.name}</strong><small>Sign out</small></span><LogOut size={15} /></button>
        </div>
      </aside>
      <main className="main-content"><Outlet /></main>
    </div>
  )
}
