function Loader() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <div className="loader-ball" />
      <p className="text-base font-semibold text-[#FFD700]">Loading predictions...</p>
    </div>
  )
}

export default Loader
