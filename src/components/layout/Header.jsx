import { useLocation } from 'react-router-dom'
import { RefreshCw, Wifi, WifiOff } from 'lucide-react'

const PAGE_TITLES = {
  '/':            { title: 'Dashboard',         sub: 'Resumen general del sistema' },
  '/mapa':        { title: 'Mapa en vivo',      sub: 'Alertas y zonas geográficas' },
  '/zonas':       { title: 'Zonas y Usuarios',  sub: 'Gestión por zona geográfica' },
  '/solicitudes': { title: 'Solicitudes',       sub: 'Aprobar o rechazar acciones' },
  '/historial':   { title: 'Historial',         sub: 'Registro de acciones del sistema' },
}

export default function Header({ onRefresh, refreshing, wsConectado }) {
  const { pathname } = useLocation()
  const { title, sub } = PAGE_TITLES[pathname] || { title: 'Panel', sub: '' }

  return (
    <header className="flex items-center justify-between px-6 py-3.5
                       border-b border-surface-200 bg-white shadow-sm">
      <div>
        <h1 className="text-base font-semibold text-ink-primary">{title}</h1>
        {sub && <p className="text-xs text-ink-secondary mt-0.5">{sub}</p>}
      </div>

      <div className="flex items-center gap-2.5">
        {/* Estado WebSocket */}
        {wsConectado !== undefined && (
          <span className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border font-medium
            ${wsConectado
              ? 'bg-brand-50 border-brand-200 text-brand-700'
              : 'bg-surface-100 border-surface-200 text-ink-muted'}`}>
            {wsConectado
              ? <Wifi size={12} />
              : <WifiOff size={12} />}
            {wsConectado ? 'Tiempo real' : 'Sin conexión WS'}
          </span>
        )}

        {/* Estado backend */}
        <span className="flex items-center gap-1.5 text-xs text-ink-secondary bg-surface-50
                         px-3 py-1.5 rounded-full border border-surface-200">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse-slow" />
          Backend activo
        </span>

        {onRefresh && (
          <button onClick={onRefresh}
                  className="p-2 rounded-lg bg-surface-50 border border-surface-200
                             hover:border-brand-300 hover:bg-brand-50 transition-all"
                  title="Actualizar datos">
            <RefreshCw size={15} className={`text-ink-secondary ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>
    </header>
  )
}
