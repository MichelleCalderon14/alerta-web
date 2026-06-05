const VARIANTS = {
  PENDIENTE:  'bg-amber-50  text-amber-700  border-amber-200',
  APROBADA:   'bg-blue-50   text-blue-700   border-blue-200',
  USADA:      'bg-surface-100 text-ink-secondary border-surface-300',
  RECHAZADA:  'bg-red-50    text-red-700    border-red-200',
  EXPIRADA:   'bg-red-50    text-red-500    border-red-100',
  SUPER_ADMIN:'bg-purple-50 text-purple-700 border-purple-200',
  ADMIN:      'bg-blue-50   text-blue-700   border-blue-200',
  USER:       'bg-brand-50  text-brand-700  border-brand-200',
  ELIMINAR:   'bg-red-50    text-red-700    border-red-200',
  EDITAR:     'bg-blue-50   text-blue-700   border-blue-200',
  ACTIVA:     'bg-brand-50  text-brand-700  border-brand-200',
}

const LABELS = {
  PENDIENTE:   'Pendiente',
  APROBADA:    'Código activo',
  USADA:       'Ejecutada',
  RECHAZADA:   'Rechazada',
  EXPIRADA:    'Expirada',
  SUPER_ADMIN: 'Super Admin',
  ADMIN:       'Admin',
  USER:        'Usuario',
  ELIMINAR:    'Eliminar',
  EDITAR:      'Editar',
  ACTIVA:      'Activa',
}

export default function Badge({ value }) {
  const cls = VARIANTS[value] || 'bg-surface-100 text-ink-secondary border-surface-200'
  return (
    <span className={`badge border ${cls}`}>
      {LABELS[value] ?? value}
    </span>
  )
}
