import { useState, useEffect, useCallback, useRef } from 'react'
import { RefreshCw, FileText } from 'lucide-react'
import SolicitudCard from '../components/solicitudes/SolicitudCard'
import { PageLoader } from '../components/ui/Loader'
import { dashboardService } from '../services/dashboardService'
import toast from 'react-hot-toast'
import { Client } from '@stomp/stompjs'

const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const WS_URL   = API_BASE.replace(/^http/, 'ws') + '/ws-stomp'

const FILTROS = [
  { key: 'activas', label: 'Activas' },
  { key: 'todas',   label: 'Todas'   },
]

export default function SolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState([])
  const [filtro, setFiltro]           = useState('activas')
  const [loading, setLoading]         = useState(true)
  const [refreshing, setRefreshing]   = useState(false)
  const cargarRef = useRef(null)

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const data = await dashboardService.getSolicitudes(filtro)
      const normalizadas = data.map(s => ({
        ...s,
        estado: s.estado === 'ESCALADA' ? 'PENDIENTE' : s.estado
      }))
      setSolicitudes(normalizadas)
      // Notificar al Sidebar para que actualice el badge inmediatamente
      const pendientesCount = normalizadas.filter(s => s.estado === 'PENDIENTE').length
      window.dispatchEvent(new CustomEvent('solicitudes-badge-update', { detail: { count: pendientesCount } }))
    } catch {
      toast.error('Error al cargar solicitudes')
    } finally { setLoading(false); setRefreshing(false) }
  }, [filtro])

  // Mantener ref actualizada sin reconectar STOMP
  useEffect(() => { cargarRef.current = cargar }, [cargar])

  useEffect(() => { cargar(true) }, [cargar])

  // STOMP: recarga automática cuando llega nueva solicitud
  useEffect(() => {
    const client = new Client({
      brokerURL:      WS_URL,
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe('/topic/solicitudes-super-admin', () => {
          cargarRef.current?.(false)
        })
      },
    })
    client.activate()
    return () => { client.deactivate() }
  }, [])

  const pendientes = solicitudes.filter(s => s.estado === 'PENDIENTE')
  const aprobadas  = solicitudes.filter(s => s.estado === 'APROBADA')
  const resto      = solicitudes.filter(s => !['PENDIENTE', 'APROBADA'].includes(s.estado))

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 bg-surface-100 border border-surface-200 rounded-xl p-1">
          {FILTROS.map(f => (
            <button key={f.key}
                    onClick={() => setFiltro(f.key)}
                    className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all
                      ${filtro === f.key
                        ? 'bg-white text-ink-primary shadow-sm border border-surface-200'
                        : 'text-ink-secondary hover:text-ink-primary'}`}>
              {f.label}
            </button>
          ))}
        </div>

        <button onClick={() => cargar(false)} disabled={refreshing} className="btn-secondary ml-auto">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {loading ? <PageLoader /> : (
        <>
          {/* Pendientes */}
          {pendientes.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                  Pendientes de aprobación ({pendientes.length})
                </p>
              </div>
              <div className="space-y-3">
                {pendientes.map(s => <SolicitudCard key={s.id} solicitud={s} onRefresh={cargar} />)}
              </div>
            </section>
          )}

          {/* Aprobadas con código activo */}
          {aprobadas.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                  Código activo ({aprobadas.length})
                </p>
              </div>
              <div className="space-y-3">
                {aprobadas.map(s => <SolicitudCard key={s.id} solicitud={s} onRefresh={cargar} />)}
              </div>
            </section>
          )}

          {/* Historial */}
          {resto.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-surface-400" />
                <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                  Historial ({resto.length})
                </p>
              </div>
              <div className="space-y-3">
                {resto.map(s => <SolicitudCard key={s.id} solicitud={s} onRefresh={cargar} />)}
              </div>
            </section>
          )}

          {solicitudes.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-surface-100 border border-surface-200 rounded-full
                              flex items-center justify-center mx-auto mb-4">
                <FileText size={24} className="text-ink-muted" />
              </div>
              <p className="font-medium text-ink-secondary">Sin solicitudes en esta vista</p>
              <p className="text-xs text-ink-muted mt-1">Prueba cambiando el filtro</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
