import { motion } from 'framer-motion'
import { ArrowRight, BrainCircuit, ChartNoAxesCombined, Network, Orbit, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'

export default function Landing() {
  const { theme, toggleTheme } = useTheme()
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Link className="brand" to="/"><span className="brand-mark"><BrainCircuit size={20} /></span><span>RecallAI</span></Link>
        <div className="nav-actions">
          <button className="icon-button" onClick={toggleTheme} aria-label="Toggle theme">{theme === 'dark' ? '☀' : '☾'}</button>
          <Link className="button ghost" to="/login">Log in</Link>
          <Link className="button primary" to="/register">Get started</Link>
        </div>
      </nav>
      <main>
        <section className="hero-section">
          <motion.div className="hero-copy" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <span className="eyebrow"><Sparkles size={14} /> Adaptive learning intelligence</span>
            <h1>Your Learning.<br /><span>Your Pace.</span> Your Intelligence.</h1>
            <p>RecallAI understands what you know, identifies what you forget, and builds a smarter learning path just for you.</p>
            <div className="hero-buttons"><Link className="button primary large" to="/register">Get Started <ArrowRight size={17} /></Link><a className="button ghost large" href="#features">Explore Features</a></div>
          </motion.div>
          <motion.div className="hero-visual" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15, duration: 0.8 }}>
            <div className="orb-wrap"><div className="orb-ring ring-one" /><div className="orb-ring ring-two" /><div className="knowledge-orb"><BrainCircuit size={58} /><span>84%</span></div></div>
            <motion.div className="float-card mastery-card" animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 4 }}><span>Mastery</span><strong>84%</strong><div className="mini-progress"><i /></div></motion.div>
            <motion.div className="float-card retention-card" animate={{ y: [0, 7, 0] }} transition={{ repeat: Infinity, duration: 4.6 }}><Orbit size={18} /><div><span>Retention</span><strong>Strong</strong></div></motion.div>
          </motion.div>
        </section>
        <section className="trust-strip"><span>Adaptive by design</span><span>Evidence-informed</span><span>Private by default</span><span>Built for focus</span></section>
        <section className="feature-section" id="features">
          <span className="eyebrow">The intelligence behind every session</span>
          <h2>A learning system that learns <span>about you.</span></h2>
          <div className="feature-grid">
            <article><ChartNoAxesCombined /><h3>Live mastery</h3><p>Track uncertainty and mastery as you answer—not through static scores.</p></article>
            <article><Network /><h3>Concept pathways</h3><p>Explore dependencies and see exactly what to revisit before moving ahead.</p></article>
            <article><BrainCircuit /><h3>Adaptive recall</h3><p>Questions adapt to weak concepts, forgetting risk, and expected information gain.</p></article>
          </div>
        </section>
      </main>
    </div>
  )
}
