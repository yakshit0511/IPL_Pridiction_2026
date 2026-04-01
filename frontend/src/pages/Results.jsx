import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { motion } from 'framer-motion'
import Loader from '../components/Loader'
import ErrorCard from '../components/ErrorCard'
import { TEAM_COLORS } from '../constants/theme'
import toast from 'react-hot-toast'

const API_BASE = 'http://localhost:5000/api'

function parseDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00+05:30`)
  return {
    dateObj: d,
    day: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }),
    pretty: d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    }),
  }
}

function Results() {
  const [results, setResults] = useState([])
  const [topPerformers, setTopPerformers] = useState({ runs: [], wickets: [], strike_rate: [] })
  const [yesterdayMatch, setYesterdayMatch] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchResults = async () => {
    try {
      setLoading(true)
      setError('')
      const res = await axios.get(`${API_BASE}/results`)
      setResults(res.data?.matches || [])
      setTopPerformers(res.data?.top_performers || { runs: [], wickets: [], strike_rate: [] })
      setYesterdayMatch(res.data?.yesterday_match || null)
      toast.success('🏆 Model-driven results loaded!')
    } catch (err) {
      const errMsg = err?.response?.data?.error || err.message || 'Failed to load results'
      setError(errMsg)
      toast.error('⚠️ ' + errMsg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    document.title = '📈 Results | IPL 2026'
    fetchResults()
  }, [])

  const enriched = useMemo(() => {
    return results
      .map((m) => ({ ...m, ...parseDate(m.date) }))
      .sort((a, b) => b.dateObj - a.dateObj)
  }, [results])

  const heroMatch = useMemo(() => {
    if (yesterdayMatch) return { ...yesterdayMatch, ...parseDate(yesterdayMatch.date) }
    return enriched[0] || null
  }, [yesterdayMatch, enriched])

  if (loading) return <Loader />
  if (error) return <ErrorCard message={error} onRetry={fetchResults} />

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 md:px-8">
      <section className="mb-6">
        <h1 className="gold-text text-3xl font-extrabold md:text-5xl">🏏 Match Results</h1>
        <p className="mt-2 text-white/75">All completed matches generated from trained models</p>
      </section>

      <section className="mb-8">
        {heroMatch ? (
          <YesterdayHero match={heroMatch} />
        ) : (
          <div className="glass-card card-3d p-8 text-center text-white/80">No completed matches yet</div>
        )}
      </section>

      <section className="mb-10">
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">All Past Results</h2>
        <div className="max-h-[720px] space-y-4 overflow-y-auto pr-1">
          {enriched.map((match, idx) => {
            const team1Style = TEAM_COLORS[match.team1] || TEAM_COLORS.MI
            const team2Style = TEAM_COLORS[match.team2] || TEAM_COLORS.CSK

            return (
              <motion.div
                key={`${match.match_no}-${match.date}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.35) }}
                className="rounded-2xl border border-white/10 bg-[rgba(255,255,255,0.03)] p-4"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#FFD700]">
                  <p className="font-semibold">{match.pretty} ({match.day})</p>
                  <p className="text-white/80">#{match.match_no}</p>
                </div>

                <div
                  className="glass-card card-3d rounded-2xl p-4"
                  style={{
                    border: '1px solid rgba(255,255,255,0.12)',
                    background: `linear-gradient(120deg, ${team1Style.primary}16, ${team2Style.primary}16)`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">
                      <span style={{ color: team1Style.primary, fontWeight: 700 }}>{match.team1}</span> {match.score_team1}
                      {'  '}vs{'  '}
                      <span style={{ color: team2Style.primary, fontWeight: 700 }}>{match.team2}</span> {match.score_team2}
                    </p>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300">
                      {match.winner}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-white/70">📍 {match.venue} • {match.result_text} • conf {match.confidence}</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold text-[#FFD700]">Top Performers (Model + Auction Valid Squads)</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <LeaderCard title="Most Runs" rows={topPerformers.runs || []} suffix=" runs" color="#FFD700" />
          <LeaderCard title="Most Wickets" rows={topPerformers.wickets || []} suffix=" wkts" color="#FF8C00" />
          <LeaderCard title="Best Strike Rate" rows={topPerformers.strike_rate || []} suffix=" SR" color="#00D4FF" />
        </div>
      </section>
    </div>
  )
}

function YesterdayHero({ match }) {
  const winnerColor = TEAM_COLORS[match.winner] || TEAM_COLORS.MI
  const team1Style = TEAM_COLORS[match.team1] || TEAM_COLORS.MI
  const team2Style = TEAM_COLORS[match.team2] || TEAM_COLORS.CSK

  return (
    <motion.article
      whileHover={{ y: -6, rotateX: 1.8, rotateY: 1.2 }}
      className="overflow-hidden rounded-3xl border border-white/10 p-[1px]"
      style={{
        background: `linear-gradient(120deg, #0b1428, #1a2338)`,
        boxShadow: `0 0 35px ${winnerColor.glow}`,
      }}
    >
      <div className="glass-card card-3d rounded-[23px] p-6 md:p-8">
        <div className="mb-4 flex items-start justify-between gap-3">
          <span className="rounded-full border border-[#FFD70077] bg-[#FFD70022] px-3 py-1 text-xs font-bold text-[#FFD700]">
            MODEL RESULT SNAPSHOT
          </span>
          <span className="text-xs text-white/70">Match #{match.match_no}</span>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
          <p className="text-3xl font-extrabold text-center md:text-left" style={{ color: team1Style.primary }}>{match.team1}</p>
          <p className="text-center text-2xl font-extrabold text-white">VS</p>
          <p className="text-3xl font-extrabold text-center md:text-right" style={{ color: team2Style.primary }}>{match.team2}</p>
        </div>

        <h3 className="mt-5 text-center text-3xl font-extrabold text-[#FFD700]">🏆 {match.winner} Won!</h3>
        <p className="mt-1 text-center text-white/80">{match.result_text}</p>

        <p className="mt-3 text-center text-sm text-white/70">
          📍 {match.venue} • {match.pretty} • Toss: {match.toss_winner} ({match.toss_decision}) • conf {match.confidence}
        </p>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <MiniStat title="Top Scorer" value={`${match.top_scorer?.name} — ${match.top_scorer?.runs} runs (${match.top_scorer?.balls})`} />
          <MiniStat title="Top Wicket-taker" value={`${match.top_bowler?.name} — ${match.top_bowler?.wickets}/${match.top_bowler?.runs}`} />
          <MiniStat title="Player of Match" value={match.player_of_match} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-white/70">
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-200">
            Top scorer auction-valid: {match.top_scorer?.auction_valid ? 'Yes' : 'No'}
          </span>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-200">
            Top bowler auction-valid: {match.top_bowler?.auction_valid ? 'Yes' : 'No'}
          </span>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-200">
            Player of match auction-valid: {match.auction_validation?.player_of_match_valid ? 'Yes' : 'No'}
          </span>
        </div>
      </div>
    </motion.article>
  )
}

function MiniStat({ title, value }) {
  return (
    <div className="glass-card rounded-xl px-3 py-3">
      <p className="text-xs text-white/65">{title}</p>
      <p className="mt-1 text-sm font-semibold text-[#FFD700]">{value}</p>
    </div>
  )
}

function LeaderCard({ title, rows, suffix, color }) {
  const maxValue = Math.max(1, ...rows.map((r) => Number(r.value || 0)))

  return (
    <div className="glass-card card-3d rounded-2xl p-4">
      <h3 className="mb-4 text-lg font-bold text-white">{title}</h3>
      <div className="space-y-3">
        {rows.map((row) => {
          const teamColor = TEAM_COLORS[row.team] || TEAM_COLORS.MI
          const width = (Number(row.value || 0) / maxValue) * 100
          return (
            <div key={`${title}-${row.player}`}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-white/90">
                  <span className="inline-block h-2 w-2 rounded-full" style={{ background: teamColor.primary }} />
                  {row.player} ({row.team})
                </span>
                <span style={{ color }}>{row.value}{suffix}</span>
              </div>
              <div className="h-2 rounded-full bg-white/10">
                <motion.div
                  className="h-2 rounded-full"
                  style={{ background: color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${width}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default Results
