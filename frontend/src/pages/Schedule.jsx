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

function formatDate(dateStr) {
  const date = new Date(`${dateStr}T00:00:00+05:30`)
  return {
    short: date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }),
    pretty: date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }),
  }
}

function Schedule() {
  const [simulation, setSimulation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = '📅 Schedule | IPL 2026'
  }, [])

  useEffect(() => {
    const fetchSimulation = async () => {
      try {
        setLoading(true)
        setError('')
        const res = await axios.get(`${API_BASE}/season-simulation`)
        setSimulation(res.data || null)
        toast.success('📅 Full season simulation loaded!')
      } catch (err) {
        const errMsg = err?.response?.data?.error || err.message || 'Failed to load season simulation'
        setError(errMsg)
        toast.error(`⚠️ ${errMsg}`)
      } finally {
        setLoading(false)
      }
    }

    fetchSimulation()
  }, [])

  const matches = simulation?.matches || []
  const pointsTable = simulation?.points_table || []
  const playoffs = simulation?.playoffs || {}
  const top4 = playoffs?.top4 || []
  const champion = playoffs?.champion || 'TBD'
  const runnerUp = playoffs?.runner_up || 'TBD'

  const groupedByMonth = useMemo(() => {
    const grouped = {}
    for (const match of matches) {
      const month = new Date(`${match.date}T00:00:00+05:30`).toLocaleDateString('en-IN', {
        month: 'long',
        timeZone: 'Asia/Kolkata',
      })
      if (!grouped[month]) grouped[month] = []
      grouped[month].push(match)
    }
    return grouped
  }, [matches])

  const simulationConsoleText = useMemo(() => {
    const header = [
      '============================================================',
      '🏏  IPL 2026 - FULL SEASON SIMULATION',
      '============================================================',
      '',
      '  #    Date      Home   Away   Winner     Conf',
      '  ------------------------------------------------------------',
    ]

    const lines = matches.map((m) => {
      const idx = String(m.match_no).padEnd(4, ' ')
      const date = formatDate(m.date).short.padEnd(9, ' ')
      const home = String(m.team1).padEnd(5, ' ')
      const away = String(m.team2).padEnd(5, ' ')
      const win = String(m.winner || 'TBD').padEnd(8, ' ')
      const conf = Number(m.win_probability / 100).toFixed(2)
      return `  ${idx} ${date} ${home} ${away} → ${win} ${conf}`
    })

    const pointsHeader = ['', '📊 POINTS TABLE:', '    Team   P   W   L  Pts    NRR']
    const pointsRows = pointsTable.map((r, i) => {
      const rank = String(i + 1).padEnd(2, ' ')
      const team = String(r.team).toLowerCase().padStart(5, ' ')
      const p = String(r.P).padStart(3, ' ')
      const w = String(r.W).padStart(3, ' ')
      const l = String(r.L).padStart(3, ' ')
      const pts = String(r.Pts).padStart(4, ' ')
      const nrr = Number(r.NRR).toFixed(3).padStart(7, ' ')
      return `${rank}${team}${p}${w}${l}${pts}${nrr}`
    })

    const playoffHeader = ['', '🏟️  PLAYOFF SIMULATION:', '', `🏟️  TOP 4  : ${JSON.stringify(top4)}`]
    const playoffRows = (playoffs?.matches || []).map((p) => `  ${p.stage}: ${p.team1} vs ${p.team2} → 🏆 ${p.winner}  (conf: ${Number(p.confidence).toFixed(3)})`)
    const championLines = [
      '',
      '============================================================',
      `🎉 IPL 2026 CHAMPION : ${champion}`,
      `   Runner-up         : ${runnerUp}`,
    ]

    return [...header, ...lines, ...pointsHeader, ...pointsRows, ...playoffHeader, ...playoffRows, ...championLines].join('\n')
  }, [matches, pointsTable, playoffs, top4, champion, runnerUp])

  if (loading) return <Loader />
  if (error) return <ErrorCard message={error} onRetry={() => window.location.reload()} />

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 md:px-8">
      <section className="mb-6">
        <h1 className="gold-text text-3xl font-extrabold md:text-5xl">🏏 IPL 2026 - Full Season Simulation</h1>
        <p className="mt-2 max-w-3xl text-white/75">
          Every match, standings update, and playoff projection below is generated from the trained season simulation model.
        </p>
      </section>

      <section className="mb-8 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <ScrollAnimationWrapper>
          <ParallaxCard className="overflow-hidden rounded-3xl border border-white/10 bg-[#1c4598] p-0 shadow-[0_20px_60px_rgba(0,0,0,0.35)]">
            <div className="border-b border-white/10 bg-[#d62828] px-5 py-4 md:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/90">IPL 2026 Fixture Table</p>
                <h2 className="mt-1 text-2xl font-extrabold text-white md:text-4xl">Match-by-match prediction board</h2>
              </div>
              <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                74 Matches Simulated
              </span>
            </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="bg-[#d62828] text-white">
                    <th className="px-4 py-3 text-left">Match No</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Day</th>
                    <th className="px-4 py-3 text-left">Start</th>
                    <th className="px-4 py-3 text-left">Home</th>
                    <th className="px-4 py-3 text-left">Away</th>
                    <th className="px-4 py-3 text-left">Venue</th>
                    <th className="px-4 py-3 text-left">Winner</th>
                    <th className="px-4 py-3 text-left">Conf</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((match) => {
                    const homeColor = TEAM_COLORS[match.team1] || TEAM_COLORS.MI
                    const awayColor = TEAM_COLORS[match.team2] || TEAM_COLORS.CSK
                    const winnerColor = TEAM_COLORS[match.winner] || TEAM_COLORS.MI
                    const date = formatDate(match.date)
                    return (
                      <tr
                        key={`${match.match_no}-${match.date}`}
                        className="border-t border-white/10 odd:bg-[#244a9d] even:bg-[#2d58af]"
                      >
                        <td className="px-4 py-3 font-bold text-white">{match.match_no}</td>
                        <td className="px-4 py-3 font-semibold text-white">{date.short.toUpperCase()}</td>
                        <td className="px-4 py-3 text-white/90">{match.day.slice(0, 3)}</td>
                        <td className="px-4 py-3 text-white">{match.time || '7:30 PM'}</td>
                        <td className="px-4 py-3 font-bold" style={{ color: homeColor.primary }}>{match.team1}</td>
                        <td className="px-4 py-3 font-bold" style={{ color: awayColor.primary }}>{match.team2}</td>
                        <td className="px-4 py-3 text-white/90">{match.city}</td>
                        <td className="px-4 py-3 font-bold" style={{ color: winnerColor.primary }}>→ {match.winner}</td>
                        <td className="px-4 py-3 text-white/90">{Number(match.win_probability / 100).toFixed(2)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </ParallaxCard>
        </ScrollAnimationWrapper>

        <div className="space-y-4">
          <ScrollAnimationWrapper delay={0.05}>
            <div className="glass-card card-3d rounded-3xl p-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD700]">Champion Projection</p>
              <h3 className="mt-2 text-4xl font-extrabold text-white">{champion}</h3>
              <p className="mt-1 text-white/75">Runner-up: {runnerUp}</p>
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.1}>
            <div className="glass-card card-3d rounded-3xl p-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD700]">Top 4</p>
              <div className="mt-3 space-y-2">
                {top4.map((team, index) => {
                  const color = TEAM_COLORS[team] || TEAM_COLORS.MI
                  return (
                    <div key={`${team}-${index}`} className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2">
                      <span className="font-semibold" style={{ color: color.primary }}>{index + 1}. {team}</span>
                      <span className="text-xs text-white/70">Playoff spot</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </ScrollAnimationWrapper>

          <ScrollAnimationWrapper delay={0.15}>
            <div className="glass-card card-3d rounded-3xl p-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFD700]">Model Summary</p>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <SummaryBox label="Winner Conf" value={`${(playoffs?.final?.confidence ? playoffs.final.confidence * 100 : 0).toFixed(1)}%`} />
                <SummaryBox label="Matches" value={`${matches.length}`} />
                <SummaryBox label="Points Table" value={`${pointsTable.length} teams`} />
                <SummaryBox label="Playoff Teams" value={`${top4.length}`} />
              </div>
            </div>
          </ScrollAnimationWrapper>
        </div>
      </section>

      <section className="mb-8">
        <div className="glass-card rounded-2xl border border-white/15 p-4 md:p-6">
          <h2 className="mb-3 text-xl font-bold text-[#FFD700]">Console Prediction View</h2>
          <pre className="max-h-[520px] overflow-auto rounded-xl bg-[#020612] p-4 text-xs leading-6 text-white/90 md:text-sm">
            {simulationConsoleText}
          </pre>
        </div>
      </section>

      <section className="mb-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#FFD700]">Points Table</h2>
          <p className="text-sm text-white/65">Generated after simulating all league matches</p>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-[920px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="bg-white/5 text-white/80">
                <th className="px-3 py-3 text-left">Rank</th>
                <th className="px-3 py-3 text-left">Team</th>
                <th className="px-3 py-3 text-left">P</th>
                <th className="px-3 py-3 text-left">W</th>
                <th className="px-3 py-3 text-left">L</th>
                <th className="px-3 py-3 text-left">Pts</th>
                <th className="px-3 py-3 text-left">NRR</th>
              </tr>
            </thead>
            <tbody>
              {pointsTable.map((row) => {
                const color = TEAM_COLORS[row.team] || TEAM_COLORS.MI
                return (
                  <tr key={row.team} className="bg-[rgba(255,255,255,0.03)]">
                    <td className="px-3 py-3 font-semibold text-white/85">{row.rank}</td>
                    <td className="px-3 py-3 text-lg font-extrabold" style={{ color: color.primary }}>{row.team}</td>
                    <td className="px-3 py-3">{row.P}</td>
                    <td className="px-3 py-3">{row.W}</td>
                    <td className="px-3 py-3">{row.L}</td>
                    <td className="px-3 py-3 font-bold text-[#FFD700]">{row.Pts}</td>
                    <td className={`px-3 py-3 font-semibold ${row.NRR >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                      {row.NRR > 0 ? '+' : ''}{row.NRR.toFixed(3)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Playoff Simulation</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(playoffs?.matches || []).map((stage) => {
            const team1 = TEAM_COLORS[stage.team1] || TEAM_COLORS.MI
            const team2 = TEAM_COLORS[stage.team2] || TEAM_COLORS.CSK
            const winner = TEAM_COLORS[stage.winner] || TEAM_COLORS.MI
            return (
              <motion.article
                key={stage.stage}
                whileHover={{ y: -6, rotateX: 2, rotateY: 2 }}
                className="glass-card card-3d rounded-2xl p-4"
                style={{ borderLeft: `4px solid ${winner.primary}` }}
              >
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FFD700]">{stage.stage}</p>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                    <span style={{ color: team1.primary }}>{stage.team1}</span>
                    <span className="text-white/60">vs</span>
                    <span style={{ color: team2.primary }}>{stage.team2}</span>
                  </div>
                  <div className="rounded-xl bg-[rgba(255,215,0,0.08)] px-3 py-2 text-center text-[#FFD700]">
                    🏆 {stage.winner} won
                  </div>
                  <p className="text-center text-xs text-white/65">Confidence {Number(stage.confidence * 100).toFixed(1)}%</p>
                </div>
              </motion.article>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Monthly Flow</h2>
        <div className="space-y-8">
          {Object.entries(groupedByMonth).map(([month, monthMatches]) => (
            <div key={month}>
              <h3 className="mb-3 text-lg font-bold text-white">{month}</h3>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {monthMatches.map((match) => {
                  const homeColor = TEAM_COLORS[match.team1] || TEAM_COLORS.MI
                  const awayColor = TEAM_COLORS[match.team2] || TEAM_COLORS.CSK
                  return (
                    <div key={`${match.match_no}-${match.date}`} className="glass-card card-3d rounded-2xl p-4">
                      <div className="flex items-center justify-between text-xs text-white/60">
                        <span>Match #{match.match_no}</span>
                        <span>{formatDate(match.date).pretty}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-lg font-bold">
                        <span style={{ color: homeColor.primary }}>{match.team1}</span>
                        <span className="text-white/50">vs</span>
                        <span style={{ color: awayColor.primary }}>{match.team2}</span>
                      </div>
                      <p className="mt-2 text-sm text-[#FFD700]">Winner: {match.winner}</p>
                      <p className="text-xs text-white/65">Confidence {Number(match.win_probability / 100).toFixed(2)}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function SummaryBox({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <p className="text-xs text-white/65">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#FFD700]">{value}</p>
    </div>
  )
}

export default Schedule
