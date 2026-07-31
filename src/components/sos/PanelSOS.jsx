import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ChevronDown, ChevronUp, MapPin, Clock, Shield, CheckCircle, Wifi, WifiOff } from 'lucide-react'
import { useSos } from '../../context/SosContext'

export default function PanelSOS() {
  const { alertasActivas, totalActivas, wsConectado, aceptarAlerta } = useSos()
  const [expandido, setExpandido] = useState(false)
  const navigate = useNavigate()

  // Solo mostrar si hay alertas activas o si está expandido
  const hayAlertas = alertasActivas.length > 0

  const handleVerEnMapa = (alerta) => {
    if (!alerta.latitud || !alerta.longitud) return
    const params = new URLSearchParams({ lat: alerta.latitud, lng: alerta.longitud, zoom: '16' })
    navigate(`/mapa?${params}`)
  }

  return (
    <div className="fixed bottom-4 right-4 z-[9000] w-80 max-w-[calc(100vw-2rem)]">
      {/* Lista de alertas (cuando expandido) */}
      {expandido && (
        <div className="mb-2 bg-white border border-surface-200 rounded-xl shadow-card-lg
                        max-h-80 overflow-y-auto animate-slide-up">
          <div className="px-4 py-3 border-b border-surface-100">
            <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
              Alertas SOS en tiempo real
            </p>
          </div>

          {alertasActivas.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-10 h-10 bg-brand-50 border border-brand-200 rounded-full
                              flex items-center justify-center mb-2">
                <Shield size={18} className="text-brand-500" />
              </div>
              <p className="text-xs text-ink-secondary font-medium">Sin alertas activas</p>
              <p className="text-xs text-ink-muted mt-0.5">
                {wsConectado ? 'Escuchando en tiempo real…' : 'Actualización manual'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-surface-100">
              {alertasActivas.map((a, idx) => (
                <AlertaRow
                  key={a.id ?? `${a.usuario}-${idx}`}
                  alerta={a}
                  onAceptar={() => aceptarAlerta(a.id)}
                  onVerMapa={() => handleVerEnMapa(a)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Botón / Tab principal */}
      <button
        onClick={() => setExpandido(v => !v)}
        className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl
                    shadow-card-lg border transition-all duration-200 font-medium text-sm
                    ${totalActivas > 0
                      ? 'bg-red-600 border-red-700 text-white hover:bg-red-700'
                      : 'bg-white border-surface-200 text-ink-secondary hover:bg-surface-50'}`}
      >
        <div className="flex items-center gap-2.5">
          {/* Ícono con badge */}
          <div className="relative">
            <AlertTriangle size={18} className={totalActivas > 0 ? 'text-white' : 'text-ink-muted'} />
            {totalActivas > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-yellow-400 text-red-800 text-xs
                               font-bold rounded-full flex items-center justify-center animate-pulse">
                {totalActivas > 9 ? '9+' : totalActivas}
              </span>
            )}
          </div>
          <span>
            {totalActivas > 0
              ? `${totalActivas} SOS activo${totalActivas > 1 ? 's' : ''}`
              : 'Panel SOS'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Indicador WebSocket */}
          <div className={`w-2 h-2 rounded-full ${wsConectado ? 'bg-green-400 animate-pulse' : 'bg-surface-300'}`}
               title={wsConectado ? 'Tiempo real activo' : 'Modo manual'} />
          {expandido ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </div>
      </button>
    </div>
  )
}

function AlertaRow({ alerta, onAceptar, onVerMapa }) {
  const esActiva   = alerta.estado === 'ACTIVA'
  const esAceptada = alerta.estado === 'ACEPTADA'

  return (
    <div className={`px-4 py-3 transition-colors ${esActiva ? 'bg-red-50' : 'bg-white hover:bg-surface-50'}`}>
      {/* Encabezado */}
      <div className="flex items-start gap-2.5 mb-2">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5
          ${esActiva ? 'bg-red-100 border border-red-300' : 'bg-surface-100 border border-surface-200'}`}>
          <AlertTriangle size={14} className={esActiva ? 'text-red-600' : 'text-ink-muted'} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-ink-primary truncate">{alerta.usuario}</span>
            <EstadoBadge estado={alerta.estado} />
          </div>
          <p className="text-xs text-ink-secondary">{alerta.zona}</p>
        </div>
      </div>

      {/* Metadatos */}
      <div className="flex items-center gap-3 text-xs text-ink-muted mb-2.5 pl-10">
        <span className="flex items-center gap-1">
          <Clock size={10} />
          {alerta.fechaFormateada || alerta.getFechaFormateada?.() || '—'}
        </span>
        {alerta.latitud && (
          <span className="flex items-center gap-1">
            <MapPin size={10} />
            {Number(alerta.latitud).toFixed(3)}, {Number(alerta.longitud).toFixed(3)}
          </span>
        )}
      </div>

      {/* Botones */}
      <div className="flex gap-2 pl-10">
        {esActiva && alerta.id && (
          <button
            onClick={onAceptar}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                       bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm"
          >
            <CheckCircle size={12} />
            Aceptar alerta
          </button>
        )}
        {alerta.latitud && (
          <button
            onClick={onVerMapa}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                       bg-white hover:bg-brand-50 border border-surface-200 hover:border-brand-200
                       text-ink-secondary hover:text-brand-700 transition-all"
          >
            <MapPin size={12} />
            Ver mapa
          </button>
        )}
      </div>
    </div>
  )
}

function EstadoBadge({ estado }) {
  const cfg = {
    ACTIVA:   'bg-red-100   text-red-700   border-red-200   animate-pulse',
    ACEPTADA: 'bg-amber-50  text-amber-700 border-amber-200',
    DETENIDA: 'bg-surface-100 text-ink-muted border-surface-200',
  }
  const labels = { ACTIVA: '● Activa', ACEPTADA: '✓ Aceptada', DETENIDA: '○ Detenida' }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${cfg[estado] || cfg.DETENIDA}`}>
      {labels[estado] ?? estado}
    </span>
  )
}
