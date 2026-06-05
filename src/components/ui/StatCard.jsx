const COLOR_MAP = {
  red:    { bg: 'bg-red-50',    border: 'border-red-200',    icon: 'text-red-600',    num: 'text-red-600'    },
  green:  { bg: 'bg-brand-50',  border: 'border-brand-200',  icon: 'text-brand-600',  num: 'text-brand-700'  },
  blue:   { bg: 'bg-blue-50',   border: 'border-blue-200',   icon: 'text-blue-600',   num: 'text-blue-700'   },
  orange: { bg: 'bg-amber-50',  border: 'border-amber-200',  icon: 'text-amber-600',  num: 'text-amber-700'  },
  purple: { bg: 'bg-purple-50', border: 'border-purple-200', icon: 'text-purple-600', num: 'text-purple-700' },
}

export default function StatCard({ icon: Icon, label, value, sub, color = 'blue', loading }) {
  const c = COLOR_MAP[color] || COLOR_MAP.blue

  return (
    <div className="card group cursor-default">
      <div className="flex items-start justify-between mb-4">
        <div className={`p-2.5 rounded-xl border ${c.bg} ${c.border}`}>
          {Icon && <Icon size={20} className={c.icon} />}
        </div>
      </div>
      {loading ? (
        <>
          <div className="w-20 h-8 skeleton rounded mb-1.5" />
          <div className="w-28 h-4 skeleton rounded" />
        </>
      ) : (
        <>
          <p className={`text-3xl font-bold tabular-nums ${c.num}`}>{value ?? '—'}</p>
          <p className="text-sm text-ink-secondary mt-0.5">{label}</p>
          {sub && <p className="text-xs text-ink-muted mt-1">{sub}</p>}
        </>
      )}
    </div>
  )
}
