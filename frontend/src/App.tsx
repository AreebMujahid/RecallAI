import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import AppShell from './components/layout/AppShell'
import Dashboard from './pages/Dashboard'
import Courses from './pages/Courses'
import Upload from './pages/Upload'
import QuestionBank from './pages/QuestionBank'
import AdaptiveQuiz from './pages/AdaptiveQuiz'
import KnowledgeMap from './pages/KnowledgeMap'
import Analytics from './pages/Analytics'
import RevisionPlanner from './pages/RevisionPlanner'
import Planner from './pages/Planner'
import Benchmark from './pages/Benchmark'
import Settings from './pages/Settings'

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-screen">Loading RecallAI...</div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/app"
              element={
                <Protected>
                  <AppShell />
                </Protected>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="courses" element={<Courses />} />
              <Route path="upload" element={<Upload />} />
              <Route path="questions" element={<QuestionBank />} />
              <Route path="quiz" element={<AdaptiveQuiz />} />
              <Route path="map" element={<KnowledgeMap />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="revision" element={<RevisionPlanner />} />
              <Route path="planner" element={<Planner />} />
              <Route path="benchmark" element={<Benchmark />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
