import { motion, useMotionValue, useTransform, useEffect } from 'framer-motion'

export default function CounterAnimation({ value, suffix = '', prefix = '', duration = 1.5 }) {
  const motionValue = useMotionValue(0)
  const roundedValue = useTransform(motionValue, (latest) => Math.round(latest))
  const displayValue = useTransform(roundedValue, (v) => `${prefix}${v}${suffix}`)

  useEffect(() => {
    motionValue.set(value)
  }, [value, motionValue])

  return <motion.span>{displayValue}</motion.span>
}

export function AnimatedPercentage({ value, duration = 1.5 }) {
  const motionValue = useMotionValue(0)
  const roundedValue = useTransform(motionValue, (latest) => latest.toFixed(1))

  useEffect(() => {
    const controls = motionValue.get()
    motionValue.set(0)
    motionValue.set(value)
  }, [value, motionValue])

  return <motion.span>{roundedValue}%</motion.span>
}
