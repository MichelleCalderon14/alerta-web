export function Spinner({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
         className="animate-spin text-brand-600">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3"
              strokeLinecap="round" strokeDasharray="60" strokeDashoffset="20" />
    </svg>
  )
}

export function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center h-48 gap-3">
      <Spinner size={32} />
      <p className="text-sm text-ink-secondary">Cargando…</p>
    </div>
  )
}

export function SkeletonRow() {
  return (
    <div className="flex gap-4 items-center py-3 border-b border-surface-100 last:border-0">
      <div className="w-8 h-8 skeleton rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="w-1/3 h-3 skeleton rounded" />
        <div className="w-1/2 h-3 skeleton rounded" />
      </div>
      <div className="w-20 h-6 skeleton rounded-full" />
    </div>
  )
}
