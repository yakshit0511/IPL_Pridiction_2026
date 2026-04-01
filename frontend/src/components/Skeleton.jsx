export function SkeletonCard() {
  return <div className="skeleton h-40 rounded-xl" />
}

export function SkeletonText({ lines = 3 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="skeleton h-4 rounded" style={{ width: idx === lines - 1 ? '80%' : '100%' }} />
      ))}
    </div>
  )
}

export function SkeletonTable({ rows = 5, cols = 6 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex gap-3">
          {Array.from({ length: cols }).map((_, colIdx) => (
            <div key={colIdx} className="skeleton h-8 flex-1 rounded" />
          ))}
        </div>
      ))}
    </div>
  )
}

export function SkeletonGrid({ count = 6, cols = 3 }) {
  return (
    <div className={`grid gap-4 md:grid-cols-${cols}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton h-48 rounded-xl" />
      ))}
    </div>
  )
}

export function SkeletonBars({ count = 3 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="space-y-2">
          <div className="skeleton h-4 w-24 rounded" />
          <div className="skeleton h-6 w-full rounded" />
        </div>
      ))}
    </div>
  )
}
