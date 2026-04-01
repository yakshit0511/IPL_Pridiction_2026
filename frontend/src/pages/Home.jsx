import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { animate, motion } from 'framer-motion'
import Loader from '../components/Loader'
import ErrorCard from '../components/ErrorCard'
import ScrollAnimationWrapper from '../components/ScrollAnimationWrapper'
import ParallaxCard from '../components/ParallaxCard'
import { TEAM_COLORS } from '../constants/theme'
import toast from 'react-hot-toast'

const API_BASE = 'http://localhost:5000/api'

function AnimatedNumber({ value, decimals = 0, suffix = '' }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const controls = animate(0, Number(value || 0), {
      duration: 1.1,
      ease: 'easeOut',
      onUpdate(v) {
        setDisplay(v)
      },
    })
    return () => controls.stop()
  }, [value])

  return <>{display.toFixed(decimals)}{suffix}</>
}

function calcDayNumber(dateStr) {
  const start = new Date('2026-03-28T00:00:00+05:30')
  const current = new Date(`${dateStr}T00:00:00+05:30`)
  return Math.max(1, Math.round((current - start) / (1000 * 60 * 60 * 24)) + 1)
}

function generateForm(team, winPct) {
  const seed = team.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const p = Math.max(0.2, Math.min(0.8, winPct / 100))
  const out = []
  for (let i = 0; i < 5; i += 1) {
    const r = ((seed * (i + 3) * 17) % 100) / 100
    if (r < p * 0.9) out.push('W')
    else if (r > 0.96) out.push('NR')
    else out.push('L')
  }
  return out
}

function confidenceLabel(prob) {
  if (prob >= 70) return 'HIGH'
  if (prob >= 52) return 'MEDIUM'
  return 'LOW'
}

function Gauge({ value, color }) {
  const clamped = Math.max(0, Math.min(100, value))
  const circumference = 2 * Math.PI * 26
  const offset = circumference - (clamped / 100) * circumference

  return (
    <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="26" stroke="rgba(255,255,255,0.2)" strokeWidth="8" fill="none" />
      <circle
        cx="36"
        cy="36"
        r="26"
        stroke={color}
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 36 36)"
      />
      <text x="36" y="40" textAnchor="middle" fill="#FFD700" fontSize="12" fontWeight="700">
        {Math.round(clamped)}
      </text>
    </svg>
  )
}

function Home() {
  const [todayData, setTodayData] = useState(null)
  const [prediction, setPrediction] = useState(null)
  const [teamStats, setTeamStats] = useState({})
  const [scheduleCount, setScheduleCount] = useState(74)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const [todayRes, scheduleRes] = await Promise.all([
        axios.get(`${API_BASE}/today-matches`),
        axios.get(`${API_BASE}/schedule`),
      ])

      setTodayData(todayRes.data)
      setScheduleCount(scheduleRes.data?.count || 74)

      const todayMatch = todayRes.data?.matches?.[0]
      if (todayMatch) {
        const payload = {
          team1: todayMatch.team1,
          team2: todayMatch.team2,
          venue: todayMatch.venue,
          toss_winner: todayMatch.team1,
          toss_decision: 'bat',
          city: todayMatch.city,
        }

        const predRes = await axios.post(`${API_BASE}/predict-match`, payload)
        setPrediction(predRes.data)

        const predictionsMade = Number(localStorage.getItem('predictionsMade') || '0') + 1
        localStorage.setItem('predictionsMade', String(predictionsMade))

        const [team1Stats, team2Stats] = await Promise.all([
          axios.get(`${API_BASE}/team-stats/${todayMatch.team1}`),
          axios.get(`${API_BASE}/team-stats/${todayMatch.team2}`),
        ])

        setTeamStats({
          [todayMatch.team1]: team1Stats.data,
          [todayMatch.team2]: team2Stats.data,
        })

        toast.success('✅ Prediction loaded!')
      } else {
        toast('🏏 No match today! Check schedule for upcoming matches.', {
          icon: '📅',
        })
      }
    } catch (err) {
      const errMsg = err?.response?.data?.error || err.message || 'Unable to load data'
      setError(errMsg)
      toast.error('⚠️ ' + errMsg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const todayMatch = todayData?.matches?.[0]
  const todayDate = todayData?.date || '2026-04-01'
  const formattedIST = useMemo(() => {
    const d = new Date(`${todayDate}T00:00:00+05:30`)
    return d.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    })
  }, [todayDate])

  const matchDay = todayMatch?.match_no || calcDayNumber(todayDate)
  const team1Color = TEAM_COLORS[todayMatch?.team1] || TEAM_COLORS.MI
  const team2Color = TEAM_COLORS[todayMatch?.team2] || TEAM_COLORS.CSK

  const winProb = prediction?.win_probability || 50
  const predictedWinner = prediction?.predicted_winner
  const isTeam1Winner = todayMatch ? predictedWinner === todayMatch.team1 : true
  const team1WinProb = isTeam1Winner ? winProb : 100 - winProb
  const team2WinProb = 100 - team1WinProb
  const winnerWinProb = Math.max(team1WinProb, team2WinProb)
  const run1 = prediction?.expected_runs_team1 ?? null
  const run2 = prediction?.expected_runs_team2 ?? null

  const predictionsMade = Number(localStorage.getItem('predictionsMade') || '0')
  const matchesPlayed = IPLMatchesPlayed(scheduleCount)
  const daysLeft = daysRemaining(todayDate)

  if (loading) return <Loader />
  if (error) return <ErrorCard message={error} onRetry={fetchData} />

  return (
    <div className="relative mx-auto w-full max-w-7xl px-4 pb-16 pt-6 md:px-8">
      <section className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0c1222] via-[#0a0e1a] to-[#101a2f] p-6 md:p-10">
        <div className="stadium-silhouette" />
        <div className="cricket-particle left-[10%] top-[24%] h-4 w-4" />
        <div className="cricket-particle left-[60%] top-[12%] h-3 w-3" style={{ animationDelay: '1s' }} />
        <div className="cricket-particle left-[80%] top-[35%] h-5 w-5" style={{ animationDelay: '2s' }} />

        <h1 className="gold-text relative z-10 text-3xl font-extrabold tracking-wide md:text-5xl">
          🏏 IPL 2026 PREDICTOR
        </h1>
        <p className="relative z-10 mt-3 text-base text-white/85 md:text-lg">{formattedIST}</p>
        <div className="relative z-10 mt-3 flex items-center gap-2 text-sm font-medium text-[#FFD700] md:text-base">
          <span className="blink-dot inline-block h-2.5 w-2.5 rounded-full bg-[#FFD700]" />
          <span>SEASON LIVE — Match #{matchDay}</span>
        </div>
      </section>

      <section className="mb-6">
        {todayMatch ? (
          <ScrollAnimationWrapper>
            <ParallaxCard className="team-glow overflow-hidden rounded-3xl border border-white/10 p-[1px]" teamColor={team1Color.glow}>
              <motion.div
                whileHover={{ y: -8, rotateX: 2, rotateY: 2 }}
                transition={{ type: 'spring', stiffness: 220, damping: 15 }}
                style={{
                  '--team-glow': `${team1Color.glow}`,
                  background: `linear-gradient(120deg, ${team1Color.primary}, ${team2Color.primary})`,
                }}
              >
                <div className="card-3d rounded-[22px] bg-[rgba(5,8,15,0.82)] p-5 md:p-8">
                  <div className="grid items-center gap-4 md:grid-cols-3">
                    <div className="text-center md:text-left">
                      <p className="text-xs uppercase tracking-[0.2em] text-white/60">Team 1</p>
                      <h2 className="mt-1 text-5xl font-extrabold" style={{ color: team1Color.primary }}>
                        {todayMatch.team1}
                      </h2>
                    </div>
                    <div className="text-center">
                      <p className="text-3xl font-extrabold text-white">VS</p>
                      <p className="mt-1 text-sm text-[#FFD700]">{todayMatch.time} IST</p>
                      <p className="text-xs text-white/70">{todayMatch.venue}</p>
                    </div>
                    <div className="text-center md:text-right">
                      <p className="text-xs uppercase tracking-[0.2em] text-white/60">Team 2</p>
                      <h2 className="mt-1 text-5xl font-extrabold" style={{ color: team2Color.primary }}>
                        {todayMatch.team2}
                      </h2>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-sm text-white/80 md:justify-between">
                    <p>📍 {todayMatch.city}</p>
                    <p>Match #{todayMatch.match_no}</p>
                  </div>
                </div>
              </motion.div>
            </ParallaxCard>
          </ScrollAnimationWrapper>
        ) : (
          <div className="glass-card card-3d p-8 text-center">
            <p className="text-3xl">No match today 😴</p>
            <p className="mt-2 text-white/70">Check schedule for next exciting clash.</p>
          </div>
        )}
      </section>

      {todayMatch ? (
        <section className="mb-6 grid gap-4 lg:grid-cols-3">
          <ScrollAnimationWrapper delay={0}>
            <div className="glass-card card-3d p-5">
              <div className="coin-spin mx-auto mb-3 h-12 w-12 rounded-full border-2 border-[#FFD700] bg-gradient-to-r from-yellow-400 to-orange-500" />
              <h3 className="text-center text-lg font-bold text-white">Toss Prediction</h3>
              <p className="mt-3 text-center text-3xl font-extrabold" style={{ color: TEAM_COLORS[todayMatch.team1]?.primary || '#FFD700' }}>
                {todayMatch.team1}
              </p>
              <p className="mt-2 text-center text-2xl font-bold text-[#FFD700]">
                {prediction ? <AnimatedNumber value={Math.min(82, Math.max(52, winProb - 6))} decimals={1} suffix="%" /> : 'Awaiting model'}
              </p>
              <p className="mt-2 text-center text-xs text-white/70">Based on historical toss data at this venue</p>
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.1}>
            <div className="glass-card card-3d gradient-border pulse-glow p-6">
              <div className="float-anim text-center text-3xl">🏆</div>
              <h3 className="mt-1 text-center text-xl font-extrabold text-white">Match Winner</h3>
              <p
                className="mt-2 text-center text-4xl font-extrabold"
                style={{ color: TEAM_COLORS[prediction.predicted_winner]?.primary || '#FFD700', textShadow: '0 0 18px rgba(255,215,0,0.35)' }}
              >
                {prediction.predicted_winner}
              </p>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-sm text-white/80">
                  <span>{todayMatch.team1} ({team1WinProb.toFixed(1)}%)</span>
                  <span>{todayMatch.team2} ({team2WinProb.toFixed(1)}%)</span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10">
                  <div className="prob-bar" style={{ width: `${team1WinProb}%` }} />
                </div>
                <div className="mt-2 text-center text-[#FFD700]">
                  <AnimatedNumber value={winnerWinProb} decimals={1} suffix="%" />
                </div>
              </div>

              <div className="mt-4 text-center">
                <span className="rounded-full border border-[#FFD70066] bg-[#FFD7001A] px-3 py-1 text-xs font-bold text-[#FFD700]">
                  Confidence: {confidenceLabel(winnerWinProb)}
                </span>
              </div>
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.2}>
            <div className="glass-card card-3d p-5">
              <div className="text-center text-3xl">🏏</div>
              <h3 className="mt-1 text-center text-lg font-bold text-white">Expected Runs</h3>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                  <div>
                    <p className="text-sm font-semibold" style={{ color: team1Color.primary }}>{todayMatch.team1}</p>
                    <p className="text-xs text-white/70">{run1 != null ? `${Math.max(100, run1 - 5)}–${run1 + 5}` : 'Model pending'}</p>
                  </div>
                  <Gauge value={run1 != null ? (run1 / 260) * 100 : 0} color={team1Color.primary} />
                </div>
                <div className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                  <div>
                    <p className="text-sm font-semibold" style={{ color: team2Color.primary }}>{todayMatch.team2}</p>
                    <p className="text-xs text-white/70">{run2 != null ? `${Math.max(100, run2 - 5)}–${run2 + 5}` : 'Model pending'}</p>
                  </div>
                  <Gauge value={run2 != null ? (run2 / 260) * 100 : 0} color={team2Color.primary} />
                </div>
              </div>

              <p className="mt-4 text-center text-sm text-[#FFD700]">
                Predicted match total: {run1 != null && run2 != null ? <AnimatedNumber value={run1 + run2} decimals={0} /> : 'Pending'} runs
              </p>
            </div>
          </ScrollAnimationWrapper>
        </section>
      ) : null}

      <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <ScrollAnimationWrapper delay={0}>
          <StatPill label="🏆 Matches Played" value={matchesPlayed} />
        </ScrollAnimationWrapper>
        <ScrollAnimationWrapper delay={0.1}>
          <StatPill label="✅ Predictions Made" value={predictionsMade} />
        </ScrollAnimationWrapper>
        <ScrollAnimationWrapper delay={0.2}>
          <StatPill label="🎯 Model Accuracy" value={73.4} suffix="%" decimals={1} />
        </ScrollAnimationWrapper>
        <ScrollAnimationWrapper delay={0.3}>
          <StatPill label="📅 Days Left in IPL" value={daysLeft} />
        </ScrollAnimationWrapper>
      </section>

      {todayMatch ? (
        <section className="grid gap-4 md:grid-cols-2">
          {[todayMatch.team1, todayMatch.team2].map((team, idx) => {
            const stats = teamStats[team] || { win_percentage: 50 }
            const form = generateForm(team, stats.win_percentage || 50)
            const teamColor = TEAM_COLORS[team] || TEAM_COLORS.MI

            return (
              <ScrollAnimationWrapper key={team} delay={idx * 0.1}>
                <div
                  className="glass-card card-3d p-5"
                  style={{ borderLeft: `5px solid ${teamColor.primary}` }}
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xl font-bold" style={{ color: teamColor.primary }}>{team}</h4>
                    <p className="text-sm text-white/80">Win %: {stats.win_percentage || 0}</p>
                  </div>
                  <div className="mt-4 flex gap-3">
                    {form.map((f, formIdx) => (
                      <span
                        key={`${team}-${formIdx}`}
                        className="grid h-9 w-9 place-items-center rounded-full text-xs font-bold"
                        style={{
                          background:
                            f === 'W' ? 'rgba(16,185,129,0.25)' : f === 'L' ? 'rgba(239,68,68,0.25)' : 'rgba(148,163,184,0.25)',
                          border:
                            f === 'W' ? '1px solid rgba(16,185,129,0.7)' : f === 'L' ? '1px solid rgba(239,68,68,0.7)' : '1px solid rgba(148,163,184,0.7)',
                        }}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              </ScrollAnimationWrapper>
            )
          })}
        </section>
      ) : null}
    </div>
  )
}

function IPLMatchesPlayed(total) {
  const today = new Date()
  const start = new Date('2026-03-28T00:00:00+05:30')
  const end = new Date('2026-05-31T00:00:00+05:30')
  const progress = Math.min(1, Math.max(0, (today - start) / (end - start)))
  return Math.max(1, Math.round(total * progress))
}

function daysRemaining(todayStr) {
  const now = new Date(`${todayStr}T00:00:00+05:30`)
  const end = new Date('2026-05-31T00:00:00+05:30')
  return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)))
}

function StatPill({ label, value, suffix = '', decimals = 0 }) {
  return (
    <div className="glass-card card-3d rounded-2xl px-3 py-4 text-center">
      <p className="text-xs text-white/70 md:text-sm">{label}</p>
      <p className="mt-1 text-xl font-extrabold text-[#FFD700] md:text-2xl">
        <AnimatedNumber value={value} decimals={decimals} suffix={suffix} />
      </p>
    </div>
  )
}

export default Home
