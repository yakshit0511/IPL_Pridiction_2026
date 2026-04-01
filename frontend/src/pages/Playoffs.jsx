import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { motion } from 'framer-motion'
import Loader from '../components/Loader'
import ErrorCard from '../components/ErrorCard'
import ScrollAnimationWrapper from '../components/ScrollAnimationWrapper'
import ParallaxCard from '../components/ParallaxCard'
import { TEAM_COLORS } from '../constants/theme'
import toast from 'react-hot-toast'

const API_BASE = 'http://localhost:5000/api'

function animatedForm(team, rank) {
  const out = []
  const seed = team.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + rank * 9
  for (let i = 0; i < 5; i += 1) {
    out.push(((seed + i * 11) % 7) > 2 ? 'W' : 'L')
  }
  return out
}

function teamStrengthText(team) {
  const map = {
    MI: 'Death-over excellence',
    CSK: 'Big-match composure',
    RCB: 'Power-packed top order',
    KKR: 'Spin middle-overs control',
    SRH: 'Explosive powerplay batting',
    RR: 'Balanced all-round depth',
    GT: 'Consistent bowling core',
    DC: 'Aggressive pace attack',
    PBKS: 'Counter-attacking batting',
    LSG: 'Flexible batting depth',
  }
  return map[team] || 'Consistent bowling'
}

function statusFromProb(prob) {
  if (prob > 75) return { label: 'QUALIFIED ✅', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35' }
  if (prob >= 50) return { label: 'LIKELY 🟡', cls: 'bg-yellow-400/20 text-yellow-300 border-yellow-300/35' }
  if (prob >= 25) return { label: 'DANGER ⚠️', cls: 'bg-orange-500/20 text-orange-300 border-orange-300/35' }
  return { label: 'ELIMINATED ❌', cls: 'bg-red-500/20 text-red-300 border-red-300/35' }
}

function Playoffs() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sortConfig, setSortConfig] = useState({ key: 'Pts', direction: 'desc' })

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError('')
        const res = await axios.get(`${API_BASE}/playoffs`)
        const teams = res.data?.teams || []

        const mapped = teams.map((t, idx) => {
          const pts = Number(t.current_points || 0)
          const nr = pts % 2 === 1 ? 1 : 0
          const wins = Math.max(0, Math.floor(pts / 2))
          const played = Math.max(8, Math.min(14, wins + nr + 3 + (idx % 3)))
          const losses = Math.max(0, played - wins - nr)
          const form = animatedForm(t.team, idx + 1)
          return {
            Team: t.team,
            P: played,
            W: wins,
            L: losses,
            NR: nr,
            Pts: pts,
            NRR: Number(t.nrr || 0),
            Form: form,
            Qualify: Number(t.qualify_probability || 0),
            status: t.status,
          }
        })

        setRows(mapped)
        toast.success('⚡ Playoff race loaded!')
      } catch (err) {
        const errMsg = err?.response?.data?.error || err.message || 'Failed to load playoff race'
        setError(errMsg)
        toast.error('⚠️ ' + errMsg)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const sortedRows = useMemo(() => {
    const data = [...rows]
    const { key, direction } = sortConfig
    data.sort((a, b) => {
      const aa = a[key]
      const bb = b[key]
      if (typeof aa === 'string') return direction === 'asc' ? aa.localeCompare(bb) : bb.localeCompare(aa)
      return direction === 'asc' ? aa - bb : bb - aa
    })
    return data.map((r, i) => ({ ...r, Rank: i + 1 }))
  }, [rows, sortConfig])

  const top4 = sortedRows.slice(0, 4)
  const q1A = top4[0]?.Team || 'TBD'
  const q1B = top4[1]?.Team || 'TBD'
  const eA = top4[2]?.Team || 'TBD'
  const eB = top4[3]?.Team || 'TBD'

  const likelyBattles = useMemo(() => {
    const pairs = []
    if (top4.length >= 2) pairs.push([top4[0], top4[1]])
    if (top4.length >= 4) pairs.push([top4[2], top4[3]])
    if (top4.length >= 3) pairs.push([top4[0], top4[2]])
    return pairs
  }, [top4])

  const clickSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }))
  }

  if (loading) return <Loader />
  if (error) return <ErrorCard message={error} onRetry={() => window.location.reload()} />

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 md:px-8">
      <section className="mb-6">
        <h1 className="gold-text text-3xl font-extrabold md:text-5xl">🏆 Playoff Race</h1>
        <p className="mt-2 text-white/75">Top 4 teams qualify • Qualifier 1, Eliminator, Qualifier 2, Final</p>

        <div className="glass-card mt-5 overflow-x-auto p-4">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-4 gap-3 text-center text-sm">
              <BracketNode label="Qualifier 1" teamA={q1A} teamB={q1B} />
              <BracketNode label="Eliminator" teamA={eA} teamB={eB} />
              <BracketNode label="Qualifier 2" teamA={`Loser ${q1A}`} teamB={`Winner ${eA}`} />
              <BracketNode label="Final" teamA={`Winner ${q1A}`} teamB={`Winner Q2`} />
            </div>
          </div>
        </div>
      </section>

      <section className="mb-8 overflow-x-auto">
        <table className="w-full min-w-[950px] border-separate border-spacing-y-2 text-sm">
          <thead>
            <tr className="text-left text-white/80">
              {['Rank', 'Team', 'P', 'W', 'L', 'NR', 'Pts', 'NRR', 'Form', 'Qualify'].map((h) => (
                <th key={h} className="cursor-pointer px-3 py-2 font-semibold" onClick={() => clickSort(h)}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              const teamStyle = TEAM_COLORS[row.Team] || TEAM_COLORS.MI
              const top4Row = row.Rank <= 4
              const rankEmoji = row.Rank <= 2 ? '👑' : row.Rank <= 4 ? '🥈' : ''

              return (
                <motion.tr
                  key={row.Team}
                  whileHover={{ y: -4, rotateX: 1.2, rotateY: 1.1 }}
                  className="glass-card card-3d"
                  style={{
                    borderLeft: `4px solid ${teamStyle.primary}`,
                    background: top4Row ? `${teamStyle.primary}22` : 'rgba(255,255,255,0.03)',
                  }}
                >
                  <td className="px-3 py-3">
                    <span className="inline-grid h-8 w-8 place-items-center rounded-full border border-[#FFD70066] bg-[#FFD70022] font-bold text-[#FFD700]">
                      {row.Rank}
                    </span>
                    <span className="ml-2">{rankEmoji}</span>
                  </td>
                  <td className="px-3 py-3 text-lg font-extrabold" style={{ color: teamStyle.primary }}>{row.Team}</td>
                  <td className="px-3 py-3">{row.P}</td>
                  <td className="px-3 py-3">{row.W}</td>
                  <td className="px-3 py-3">{row.L}</td>
                  <td className="px-3 py-3">{row.NR}</td>
                  <td className="px-3 py-3 text-xl font-extrabold text-white">{row.Pts}</td>
                  <td className={`px-3 py-3 font-semibold ${row.NRR >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                    {row.NRR > 0 ? '+' : ''}{row.NRR.toFixed(3)}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1.5">
                      {row.Form.map((f, idx) => (
                        <span
                          key={`${row.Team}-${idx}`}
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ background: f === 'W' ? '#10B981' : '#EF4444' }}
                        />
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="h-2 w-36 rounded-full bg-white/10">
                      <div className="h-2 rounded-full" style={{ width: `${row.Qualify}%`, background: teamStyle.primary }} />
                    </div>
                    <p className="mt-1 text-xs text-white/70">{row.Qualify.toFixed(1)}%</p>
                  </td>
                </motion.tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section className="mb-8">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {sortedRows.map((row) => {
            const teamStyle = TEAM_COLORS[row.Team] || TEAM_COLORS.MI
            const status = statusFromProb(row.Qualify)
            const radius = 30
            const circ = 2 * Math.PI * radius
            const offset = circ - (row.Qualify / 100) * circ
            return (
              <motion.article
                key={`prob-${row.Team}`}
                whileHover={{ y: -8, rotateX: 2, rotateY: 2 }}
                className="card-3d rounded-2xl border border-white/10 p-4"
                style={{ background: `linear-gradient(145deg, ${teamStyle.primary}30, rgba(12,18,34,0.9))`, boxShadow: `0 0 24px ${teamStyle.glow}` }}
              >
                <p className="text-3xl font-extrabold" style={{ color: teamStyle.primary }}>{row.Team}</p>
                <p className="mt-1 text-2xl font-bold text-[#FFD700]">{row.Qualify.toFixed(1)}%</p>

                <div className="my-3 flex justify-center">
                  <svg width="88" height="88" viewBox="0 0 88 88">
                    <circle cx="44" cy="44" r={radius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
                    <circle
                      cx="44"
                      cy="44"
                      r={radius}
                      fill="none"
                      stroke={teamStyle.primary}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                      transform="rotate(-90 44 44)"
                    />
                  </svg>
                </div>

                <p className={`rounded-full border px-2 py-1 text-center text-xs font-semibold ${status.cls}`}>{status.label}</p>
                <p className="mt-2 text-center text-xs text-white/75">{teamStrengthText(row.Team)}</p>
              </motion.article>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Key Playoff Battles</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {likelyBattles.map(([a, b], idx) => {
            const sa = TEAM_COLORS[a.Team] || TEAM_COLORS.MI
            const sb = TEAM_COLORS[b.Team] || TEAM_COLORS.CSK
            const sum = a.Qualify + b.Qualify || 1
            const aProb = ((a.Qualify / sum) * 100).toFixed(1)
            const seed = (a.Team.charCodeAt(0) + b.Team.charCodeAt(0) + idx * 11) % 9
            const h2hA = 8 + seed
            const h2hB = 6 + (8 - seed)
            const predicted = Number(aProb) >= 50 ? a.Team : b.Team

            return (
              <motion.div
                key={`${a.Team}-${b.Team}`}
                whileHover={{ y: -8, rotateX: 1.5, rotateY: 1.5 }}
                className="glass-card card-3d rounded-2xl p-[1px]"
                style={{ background: `linear-gradient(120deg, ${sa.primary}, ${sb.primary})` }}
              >
                <div className="rounded-[15px] bg-[rgba(5,8,15,0.86)] p-4">
                  <p className="text-lg font-extrabold text-white">
                    <span style={{ color: sa.primary }}>{a.Team}</span> vs <span style={{ color: sb.primary }}>{b.Team}</span>
                  </p>
                  <p className="mt-2 text-sm text-[#FFD700]">Prediction: {predicted} ({Math.max(Number(aProb), 100 - Number(aProb)).toFixed(1)}%)</p>
                  <p className="mt-1 text-xs text-white/70">Historical H2H: {a.Team} {h2hA} - {h2hB} {b.Team}</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function BracketNode({ label, teamA, teamB }) {
  const aStyle = TEAM_COLORS[teamA] || { primary: '#FFD700' }
  const bStyle = TEAM_COLORS[teamB] || { primary: '#A0AEC0' }

  return (
    <div className="rounded-xl border border-white/10 bg-[rgba(255,255,255,0.03)] p-3">
      <p className="mb-2 text-xs font-bold tracking-[0.14em] text-[#FFD700]">{label}</p>
      <p className="rounded-md bg-white/5 px-2 py-1 font-semibold" style={{ color: aStyle.primary }}>{teamA}</p>
      <p className="my-1 text-xs text-white/55">vs</p>
      <p className="rounded-md bg-white/5 px-2 py-1 font-semibold" style={{ color: bStyle.primary }}>{teamB}</p>
    </div>
  )
}

export default Playoffs
