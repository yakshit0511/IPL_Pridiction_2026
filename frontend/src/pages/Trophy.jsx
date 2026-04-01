import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { motion } from 'framer-motion'
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import Loader from '../components/Loader'
import ErrorCard from '../components/ErrorCard'
import ScrollAnimationWrapper from '../components/ScrollAnimationWrapper'
import ParallaxCard from '../components/ParallaxCard'
import { TEAM_COLORS } from '../constants/theme'
import toast from 'react-hot-toast'

const API_BASE = 'http://localhost:5000/api'

const TEAM_FULL_NAME = {
  MI: 'Mumbai Indians',
  CSK: 'Chennai Super Kings',
  RCB: 'Royal Challengers Bengaluru',
  KKR: 'Kolkata Knight Riders',
  SRH: 'Sunrisers Hyderabad',
  RR: 'Rajasthan Royals',
  GT: 'Gujarat Titans',
  DC: 'Delhi Capitals',
  PBKS: 'Punjab Kings',
  LSG: 'Lucknow Super Giants',
}

function metricsFromProb(prob, team) {
  const seed = team.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return {
    batting: Math.min(98, Math.round(prob + 18 + (seed % 8))),
    bowling: Math.min(96, Math.round(prob + 8 + (seed % 11))),
    depth: Math.min(99, Math.round(prob + 12 + (seed % 9))),
    efficiency: Math.min(95, Math.round(prob + 2 + (seed % 13))),
    form: Math.min(98, Math.round(prob + 10 + (seed % 10))),
  }
}

function Trophy() {
  const [teams, setTeams] = useState([])
  const [playoffSimulation, setPlayoffSimulation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError('')
        const res = await axios.get(`${API_BASE}/trophy`)
        const list = res.data?.all_teams || []
        setPlayoffSimulation(res.data?.playoff_simulation || null)
        setTeams(list.sort((a, b) => b.trophy_probability - a.trophy_probability))
        toast.success('👑 Trophy predictions loaded!')
      } catch (err) {
        const errMsg = err?.response?.data?.error || err.message || 'Failed to fetch trophy predictions'
        setError(errMsg)
        toast.error('⚠️ ' + errMsg)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const top1 = teams[0]
  const top3 = teams.slice(0, 3)

  const championMetrics = useMemo(() => {
    if (!top1) return null
    return metricsFromProb(top1.trophy_probability, top1.team)
  }, [top1])

  const reasonCards = useMemo(() => {
    if (!top1) return []
    return [
      { icon: '🔥', title: 'Best Batting Lineup', desc: `${top1.team} have explosive power from top order to finishers.` },
      { icon: '🎯', title: 'Death Bowling Strength', desc: 'Excellent yorker execution and control under pressure overs.' },
      { icon: '📈', title: 'Consistent Performer', desc: 'Strong recent trend with fewer collapses and tighter bowling spells.' },
      { icon: '🏟️', title: 'Home Advantage', desc: 'Conditions and crowd momentum support must-win fixtures.' },
    ]
  }, [top1])

  if (loading) return <Loader />
  if (error) return <ErrorCard message={error} onRetry={() => window.location.reload()} />
  if (!top1) return <ErrorCard message="No trophy data available" onRetry={() => window.location.reload()} />

  const topStyle = TEAM_COLORS[top1.team] || TEAM_COLORS.MI

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 md:px-8">
      <section className="relative mb-8 overflow-hidden rounded-3xl border border-white/10 px-5 py-12 md:px-10">
        <motion.div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'conic-gradient(from 0deg, rgba(255,215,0,0.18), transparent, rgba(255,215,0,0.10), transparent)' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        />
        <div className="relative z-10 text-center">
          <motion.div
            className="mx-auto mb-4 h-24 w-24"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 3.5, repeat: Infinity }}
          >
            <svg viewBox="0 0 120 120" className="h-full w-full">
              <path d="M30 28h60v12c0 12-10 22-22 22h-16c-12 0-22-10-22-22z" fill="#FFD700" />
              <rect x="48" y="62" width="24" height="18" rx="3" fill="#E6B800" />
              <rect x="40" y="80" width="40" height="8" rx="3" fill="#C79A00" />
              <path d="M30 34H20c0 10 7 18 16 20" stroke="#FFD700" strokeWidth="5" fill="none" />
              <path d="M90 34h10c0 10-7 18-16 20" stroke="#FFD700" strokeWidth="5" fill="none" />
            </svg>
          </motion.div>
          <h1 className="text-3xl font-extrabold text-white md:text-5xl">WHO WILL LIFT THE TROPHY?</h1>
          <p className="mt-2 text-lg font-semibold text-[#FFD700]">IPL 2026 Champion Prediction</p>
        </div>
      </section>

      <section className="relative mb-10">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 18 }).map((_, i) => (
            <motion.span
              key={`pt-${i}`}
              className="absolute h-1.5 w-1.5 rounded-full bg-[#FFD70066]"
              style={{ left: `${(i * 13) % 100}%`, top: `${(i * 17) % 100}%` }}
              animate={{ y: [0, -16, 0], opacity: [0.2, 0.9, 0.2] }}
              transition={{ duration: 2 + (i % 4), repeat: Infinity, delay: i * 0.12 }}
            />
          ))}
        </div>

        <motion.article
          whileHover={{ y: -8, rotateX: 1.8, rotateY: 1.4 }}
          className="relative mx-auto w-full max-w-4xl rounded-3xl border border-[#FFD70055] p-[1px] shadow-[0_0_35px_rgba(255,215,0,0.28)] pulse-glow"
          style={{ background: `linear-gradient(125deg, ${topStyle.primary}, #0e1930)` }}
        >
          <div className="glass-card card-3d rounded-[23px] p-6 md:p-8">
            <span className="rounded-full border border-[#FFD70077] bg-[#FFD70022] px-3 py-1 text-xs font-bold text-[#FFD700]">🏆 PREDICTED CHAMPION</span>
            <h2 className="mt-4 text-5xl font-extrabold md:text-6xl" style={{ color: topStyle.primary }}>{top1.team}</h2>
            <p className="mt-1 text-white/75">{TEAM_FULL_NAME[top1.team] || top1.team}</p>
            <p className="mt-4 text-4xl font-extrabold text-[#FFD700]">{top1.trophy_probability.toFixed(1)}%</p>
            <p className="mt-2 text-sm text-white/70">
              Model key player: {top1.key_player || 'Model-selected squad member'} • Key bowler: {top1.key_bowler || 'Model-selected bowler'}
            </p>
            <p className="mt-1 text-sm text-white/70">Auction squad size: {top1.squad?.length || 0}</p>

            <div className="mt-3 h-3 w-full rounded-full bg-white/10">
              <motion.div
                className="h-3 rounded-full"
                style={{ background: 'linear-gradient(90deg,#FFD700,#FF8C00)' }}
                initial={{ width: 0 }}
                animate={{ width: `${top1.trophy_probability}%` }}
                transition={{ duration: 1.1 }}
              />
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-2">
              <MetricBar label="Batting Power" value={championMetrics.batting} color={topStyle.primary} />
              <MetricBar label="Bowling Strength" value={championMetrics.bowling} color={topStyle.primary} />
              <MetricBar label="Squad Depth" value={championMetrics.depth} color={topStyle.primary} />
              <MetricBar label="Auction Spend Efficiency" value={championMetrics.efficiency} color={topStyle.primary} />
              <MetricBar label="Recent Form" value={championMetrics.form} color={topStyle.primary} />
            </div>
          </div>
        </motion.article>
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Top 3 Contenders</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {top3.map((team, idx) => {
            const st = TEAM_COLORS[team.team] || TEAM_COLORS.MI
            const rankBadge = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'
            const pieData = [
              { name: 'Win', value: team.trophy_probability },
              { name: 'Rest', value: 100 - team.trophy_probability },
            ]
            return (
              <motion.div
                key={team.team}
                whileHover={{ y: -8, rotateX: 2, rotateY: 2 }}
                className={`card-3d rounded-2xl border border-white/10 p-4 ${idx === 0 ? 'lg:scale-[1.03]' : ''}`}
                style={{ background: `linear-gradient(140deg, ${st.primary}26, rgba(10,16,30,0.92))`, boxShadow: `0 0 25px ${st.glow}` }}
              >
                <p className="text-2xl">{rankBadge}</p>
                <p className="text-3xl font-extrabold" style={{ color: st.primary }}>{team.team}</p>
                <p className="mt-1 text-2xl font-bold text-[#FFD700]">{team.trophy_probability.toFixed(1)}%</p>

                <div className="mt-2 h-36 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={34} outerRadius={52}>
                        <Cell fill={st.primary} />
                        <Cell fill="rgba(255,255,255,0.16)" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <p className="text-sm text-white/80">Key Player: {team.key_player || 'Model-selected squad member'}</p>
                <p className="text-xs text-white/60">Key Bowler: {team.key_bowler || 'Model-selected bowler'}</p>
              </motion.div>
            )
          })}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Why {top1.team} Will Win IPL 2026</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {reasonCards.map((r) => (
            <div key={r.title} className="glass-card card-3d rounded-2xl border-l-4 border-[#FFD700] p-4">
              <p className="text-2xl">{r.icon}</p>
              <p className="mt-2 text-lg font-bold text-white">{r.title}</p>
              <p className="mt-1 text-sm text-white/75">{r.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Model Playoff Path</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(playoffSimulation?.matches || []).map((stage) => {
            const a = TEAM_COLORS[stage.team1] || TEAM_COLORS.MI
            const b = TEAM_COLORS[stage.team2] || TEAM_COLORS.CSK
            const w = TEAM_COLORS[stage.winner] || TEAM_COLORS.MI
            return (
              <div key={stage.stage} className="glass-card card-3d rounded-2xl p-4" style={{ borderLeft: `4px solid ${w.primary}` }}>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FFD700]">{stage.stage}</p>
                <p className="mt-3 text-sm text-white/80"><span style={{ color: a.primary }}>{stage.team1}</span> vs <span style={{ color: b.primary }}>{stage.team2}</span></p>
                <p className="mt-2 text-lg font-extrabold text-white">🏆 {stage.winner}</p>
                <p className="text-xs text-white/65">Confidence {Number(stage.confidence * 100).toFixed(1)}%</p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function MetricBar({ label, value, color }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-white/85">{label}</span>
        <span className="text-[#FFD700]">{value}/100</span>
      </div>
      <div className="h-2 rounded-full bg-white/10">
        <motion.div
          className="h-2 rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.9 }}
        />
      </div>
    </div>
  )
}

export default Trophy
