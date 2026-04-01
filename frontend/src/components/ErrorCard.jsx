function ErrorCard({ message, onRetry }) {
  return (
    <div className="glass-card mx-auto my-6 max-w-2xl border-red-400/40 bg-[rgba(180,0,0,0.18)] p-5 text-white">
      <div className="mb-2 flex items-center gap-2 text-lg font-semibold text-red-300">
        <span>⚠️</span>
        <span>Something went wrong</span>
      </div>
      <p className="text-sm text-red-100/90">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg border border-red-300/50 px-4 py-2 font-semibold text-red-100 transition hover:bg-red-500/20"
      >
        Retry
      </button>
    </div>
  )
}

export default ErrorCard
