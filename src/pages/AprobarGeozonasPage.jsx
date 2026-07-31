import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useLoadScript, GoogleMap, Polygon } from '@react-google-maps/api'
import { Hexagon, RefreshCw, CheckCircle, XCircle, Trash2 } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import { geozonaService } from '../services/geozonaService'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { Client } from '@stomp/stompjs'

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
const CUENCA = { lat: -2.9001, lng: -79.0059 }
const CONTAINER = { width: '100%', height: '320px', borderRadius: '0.75rem' }

const COLOR_HEX = { VERDE: '#2E7D32', NARANJA: '#FF6F00', ROJO: '#F44336', NEGRO: '#000000' }

const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const WS_URL   = API_BASE.replace(/^http/, 'ws') + '/ws-stomp'

export default function AprobarGeozonasPage() {
  const { user } = useAuth()
  const { isLoaded } = useLoadScript({ googleMapsApiKey: GOOGLE_MAPS_KEY })

  const [pendientes, setPendientes] = useState([])
  const [aprobadas, setAprobadas]   = useState([])
  const [loading, setLoading]       = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [seleccionada, setSeleccionada] = useState(null)
  const [seleccionadaAprobada, setSeleccionadaAprobada] = useState(null)
  const [busyId, setBusyId]         = useState(null)
  const [motivo, setMotivo]         = useState('')
  const cargarRef = useRef(null)

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const [pend, apro] = await Promise.all([
        geozonaService.pendientes(user.id),
        geozonaService.aprobadas(),
      ])
      setPendientes(pend)
      setAprobadas(apro)
      setSeleccionada(prev => {
        if (prev && pend.some(g => g.id === prev.id)) return prev
        return pend[0] ?? null
      })
      setSeleccionadaAprobada(prev => (prev && apro.some(g => g.id === prev.id)) ? prev : null)
    } catch { toast.error('Error al cargar geozonas') }
    finally { setLoading(false); setRefreshing(false) }
  }, [user?.id])

  useEffect(() => { cargarRef.current = cargar }, [cargar])
  useEffect(() => { cargar(true) }, [cargar])

  // STOMP: refrescar solo con que otro admin cree/apruebe/rechace/elimine una geozona —
  // sin necesidad de recargar la página manualmente.
  useEffect(() => {
    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe('/topic/geozonas-pendientes', () => cargarRef.current?.(false))
        client.subscribe('/topic/geozonas-actualizadas', () => cargarRef.current?.(false))
      },
    })
    client.activate()
    return () => { client.deactivate() }
  }, [])

  const porProvincia = useMemo(() => {
    const grupos = {}
    for (const g of pendientes) {
      const key = g.provincia || 'Sin provincia'
      grupos[key] = grupos[key] || []
      grupos[key].push(g)
    }
    return grupos
  }, [pendientes])

  const centro = seleccionada?.puntos?.[0] ?? CUENCA

  const aprobar = async (id) => {
    setBusyId(id)
    try {
      await geozonaService.aprobar(id, user.id)
      toast.success('Geozona aprobada — ya se ve en el mapa')
      setSeleccionada(null)
      cargar()
    } catch (e) { toast.error(e.response?.data || 'Error al aprobar') }
    finally { setBusyId(null) }
  }

  const rechazar = async (id) => {
    setBusyId(id)
    try {
      await geozonaService.rechazar(id, user.id, motivo)
      toast.success('Geozona rechazada')
      setMotivo('')
      setSeleccionada(null)
      cargar()
    } catch (e) { toast.error(e.response?.data || 'Error al rechazar') }
    finally { setBusyId(null) }
  }

  const eliminar = async (id) => {
    if (!window.confirm('¿Eliminar esta geozona? Ya no se verá en ningún mapa.')) return
    setBusyId(id)
    try {
      await geozonaService.eliminar(id, user.id)
      toast.success('Geozona eliminada')
      cargar()
    } catch (e) { toast.error(e.response?.data || 'Error al eliminar') }
    finally { setBusyId(null) }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-primary flex items-center gap-2">
            <Hexagon size={22} className="text-brand-600" /> Aprobar Geozonas
          </h1>
          <p className="text-sm text-ink-secondary">Geozonas dibujadas por administradores de zona, agrupadas por provincia</p>
        </div>
        <button onClick={() => cargar()} disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-surface-200
                     text-ink-secondary hover:bg-surface-100 transition-colors">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {pendientes.length === 0 && (
        <div className="text-center py-10 text-ink-muted text-sm">No hay geozonas pendientes de revisión.</div>
      )}

      {pendientes.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-1 space-y-4 max-h-[520px] overflow-y-auto pr-1">
            {Object.entries(porProvincia).map(([provincia, lista]) => (
              <div key={provincia}>
                <p className="text-xs font-semibold text-ink-muted uppercase mb-1.5">{provincia}</p>
                <div className="space-y-2">
                  {lista.map(g => (
                    <button key={g.id} onClick={() => setSeleccionada(g)}
                      className={`w-full text-left bg-white border rounded-lg p-3 transition-colors
                                  ${seleccionada?.id === g.id ? 'border-brand-400 ring-1 ring-brand-200' : 'border-surface-200 hover:bg-surface-50'}`}>
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ background: COLOR_HEX[g.color] }} />
                        <span className="text-sm font-medium text-ink-primary">{g.zona}</span>
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">Por {g.adminNombre} · {g.fechaCreacion}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-2 space-y-3">
            {isLoaded ? (
              <GoogleMap mapContainerStyle={CONTAINER} center={centro} zoom={15}>
                {seleccionada?.puntos?.length >= 2 && (
                  <Polygon
                    path={seleccionada.puntos}
                    options={{
                      strokeColor: COLOR_HEX[seleccionada.color],
                      fillColor: COLOR_HEX[seleccionada.color],
                      fillOpacity: 0.25,
                      strokeWeight: 2,
                    }}
                  />
                )}
              </GoogleMap>
            ) : <PageLoader />}

            {seleccionada && (
              <div className="bg-white border border-surface-200 rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-ink-primary">{seleccionada.zona} — {seleccionada.color}</p>
                  <p className="text-xs text-ink-muted">Dibujada por {seleccionada.adminNombre} el {seleccionada.fechaCreacion}</p>
                </div>
                <input value={motivo} onChange={e => setMotivo(e.target.value)}
                  placeholder="Motivo de rechazo (opcional)"
                  className="w-full text-sm border border-surface-200 rounded-lg px-3 py-2" />
                <div className="flex gap-2">
                  <button onClick={() => aprobar(seleccionada.id)} disabled={busyId === seleccionada.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg
                               bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40">
                    <CheckCircle size={14} /> Aprobar
                  </button>
                  <button onClick={() => rechazar(seleccionada.id)} disabled={busyId === seleccionada.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg
                               bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 disabled:opacity-40">
                    <XCircle size={14} /> Rechazar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Geozonas ya aprobadas — clic para verla en el mapa, con opción de eliminar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1 space-y-3">
          <h2 className="text-sm font-semibold text-ink-primary">Geozonas aprobadas ({aprobadas.length})</h2>
          {aprobadas.length === 0 && <p className="text-sm text-ink-muted">Aún no hay geozonas aprobadas.</p>}
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {aprobadas.map(g => (
              <button key={g.id} onClick={() => setSeleccionadaAprobada(g)}
                className={`w-full text-left bg-white border rounded-xl p-3 flex items-center justify-between gap-2 transition-colors
                            ${seleccionadaAprobada?.id === g.id ? 'border-brand-400 ring-1 ring-brand-200' : 'border-surface-200 hover:bg-surface-50'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: COLOR_HEX[g.color] }} />
                  <div className="min-w-0">
                    <p className="text-sm text-ink-primary truncate">{g.zona} <span className="text-ink-muted">· {g.provincia}</span></p>
                    <p className="text-xs text-ink-muted">Por {g.adminNombre} · {g.fechaCreacion}</p>
                  </div>
                </div>
                <span
                  role="button"
                  onClick={(e) => { e.stopPropagation(); eliminar(g.id) }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg shrink-0
                             bg-red-50 text-red-700 border border-red-200 hover:bg-red-100
                             disabled:opacity-40 cursor-pointer">
                  <Trash2 size={14} />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2">
          {seleccionadaAprobada ? (
            isLoaded ? (
              <GoogleMap
                mapContainerStyle={CONTAINER}
                center={seleccionadaAprobada.puntos?.[0] ?? CUENCA}
                zoom={15}
              >
                {seleccionadaAprobada.puntos?.length >= 2 && (
                  <Polygon
                    path={seleccionadaAprobada.puntos}
                    options={{
                      strokeColor: COLOR_HEX[seleccionadaAprobada.color],
                      fillColor: COLOR_HEX[seleccionadaAprobada.color],
                      fillOpacity: 0.25,
                      strokeWeight: 2,
                    }}
                  />
                )}
              </GoogleMap>
            ) : <PageLoader />
          ) : (
            <div className="h-[320px] flex items-center justify-center bg-surface-50 border border-dashed border-surface-200 rounded-xl text-sm text-ink-muted">
              Toca una geozona aprobada para verla en el mapa
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
