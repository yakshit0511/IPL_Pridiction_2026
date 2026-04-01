import { lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Navbar from './components/Navbar'
import Loader from './components/Loader'

// Lazy load pages for code splitting
const Home = lazy(() => import('./pages/Home'))
const Schedule = lazy(() => import('./pages/Schedule'))
const Results = lazy(() => import('./pages/Results'))
const Playoffs = lazy(() => import('./pages/Playoffs'))
const Trophy = lazy(() => import('./pages/Trophy'))

function App() {
  const location = useLocation()

  const pageVariants = {
    initial: {
      opacity: 0,
      x: 100,
    },
    animate: {
      opacity: 1,
      x: 0,
      transition: {
        duration: 0.3,
        ease: 'easeOut',
      },
    },
    exit: {
      opacity: 0,
      x: -100,
      transition: {
        duration: 0.3,
        ease: 'easeIn',
      },
    },
  }

  return (
    <div className="min-h-screen bg-[#05080f] text-[#F0F0F0]">
      <Navbar />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <Suspense fallback={<Loader />}>
                <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
                  <Home />
                </motion.div>
              </Suspense>
            }
          />
          <Route
            path="/schedule"
            element={
              <Suspense fallback={<Loader />}>
                <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
                  <Schedule />
                </motion.div>
              </Suspense>
            }
          />
          <Route
            path="/results"
            element={
              <Suspense fallback={<Loader />}>
                <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
                  <Results />
                </motion.div>
              </Suspense>
            }
          />
          <Route
            path="/playoffs"
            element={
              <Suspense fallback={<Loader />}>
                <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
                  <Playoffs />
                </motion.div>
              </Suspense>
            }
          />
          <Route
            path="/trophy"
            element={
              <Suspense fallback={<Loader />}>
                <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
                  <Trophy />
                </motion.div>
              </Suspense>
            }
          />
        </Routes>
      </AnimatePresence>
    </div>
  )
}

export default App
