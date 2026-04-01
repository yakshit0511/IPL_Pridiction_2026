import { useState } from 'react'
import { NavLink } from 'react-router-dom'

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Schedule', to: '/schedule' },
  { label: 'Results', to: '/results' },
  { label: 'Playoffs', to: '/playoffs' },
  { label: 'Trophy', to: '/trophy' },
]

function Navbar() {
  const [open, setOpen] = useState(false)

  const linkClass = ({ isActive }) =>
    `relative px-2 py-1 text-sm md:text-base transition-all duration-300 ${
      isActive ? 'text-[#FFD700]' : 'text-white/85 hover:text-[#FFD700] hover:drop-shadow-[0_0_10px_rgba(255,215,0,0.6)]'
    }`

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[rgba(255,215,0,0.15)] bg-[rgba(5,8,15,0.85)] backdrop-blur-xl">
      <div className="shine pointer-events-none absolute inset-0 opacity-60" />
      <div className="relative mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-8">
        <div className="flex items-center gap-2">
          <span className="text-xl">🏏</span>
          <span className="text-xl font-extrabold tracking-wide text-[#FFD700]">IPL</span>
          <span className="text-sm font-medium text-white md:text-base">2026 Predictor</span>
        </div>

        <button
          className="rounded-lg border border-white/20 p-2 text-white md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
          type="button"
        >
          <div className="space-y-1">
            <span className="block h-[2px] w-5 bg-white" />
            <span className="block h-[2px] w-5 bg-white" />
            <span className="block h-[2px] w-5 bg-white" />
          </div>
        </button>

        <nav className="hidden items-center gap-5 md:flex">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive ? <span className="absolute -bottom-1 left-0 h-[2px] w-full bg-[#FFD700]" /> : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {open ? (
        <nav className="border-t border-white/10 px-4 pb-4 md:hidden">
          <div className="flex flex-col gap-2 pt-3">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={linkClass}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  )
}

export default Navbar
