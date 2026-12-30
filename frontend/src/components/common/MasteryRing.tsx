import { useEffect } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'

export default function MasteryRing({ value, label }: { value: number; label: string }) {
  const reduced = useReducedMotion()
  const progress = useMotionValue(0)
  const text = useTransform(progress, (current) => `${Math.round(current * 100)}%`)
  useEffect(() => {
    if (reduced) {
      progress.set(value)
      return
    }
    const controls = animate(progress, value, { duration: 1.2, ease: 'easeOut' })
    return () => controls.stop()
  }, [progress, reduced, value])
  return <div className="mastery-ring" role="img" aria-label={`${label}: ${Math.round(value * 100)}%`}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle className="ring-track" cx="60" cy="60" r="51" />
      {value > 0 && <motion.circle className="ring-value" cx="60" cy="60" r="51" style={{ pathLength: progress }} />}
    </svg>
    <div aria-hidden="true"><motion.strong>{text}</motion.strong><span>{label}</span></div>
  </div>
}
