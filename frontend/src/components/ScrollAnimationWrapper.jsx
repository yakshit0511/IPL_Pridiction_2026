import { motion } from 'framer-motion'

export default function ScrollAnimationWrapper({ children, delay = 0, stagger = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.6,
        delay,
        ease: 'easeOut',
      }}
      viewport={{ once: true, amount: 0.3 }}
      className={stagger ? 'motion-stagger-container' : ''}
    >
      {children}
    </motion.div>
  )
}

export function ScrollAnimationGroup({ children, staggerDelay = 0.1 }) {
  const childrenArray = Array.isArray(children) ? children : [children]

  return (
    <>
      {childrenArray.map((child, idx) => (
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: idx * staggerDelay,
            ease: 'easeOut',
          }}
          viewport={{ once: true, amount: 0.3 }}
        >
          {child}
        </motion.div>
      ))}
    </>
  )
}
