import { useState, useCallback, useMemo } from 'react'
import { useLoadScript, GoogleMap, Polygon, Marker } from '@react-google-maps/api'
import { Hexagon, RefreshCw, Undo2, Send, Trash2 } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import { geozonaService } from '../services/geozonaService'
import { useAuth } from '../context/AuthContext'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { Client } from '@stomp/stompjs'

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
const CUENCA = { lat: -2.9001, lng: -79.0059 }
const CONTAINER = { width: '100%', height: '420px', borderRadius: '0.75rem' }

const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const WS_URL   = API_BASE.replace(/^http/, 'ws') + '/ws-stomp'

const COLORES = {
  VERDE:   { hex: '#2E7D32', label: 'Verde — tranquila' },
  NARANJA: { hex: '#FF6F00', label: 'Naranja — algunos incidentes' },
  ROJO:    { hex: '#F44336', label: 'Roja — peligrosa' },
  NEGRO:   { hex: '#000000', label: 'Negra — prohibido el ingreso' },
}

const ESTADO_BADGE = {
  PENDIENTE: 'bg-amber-50 text-amber-700 border-amber-200',
  APROBADA:  'bg-brand-50 text-brand-700 border-brand-200',
  RECHAZADA: 'bg-red-50 text-red-700 border-red-200',
}

export default function GeozonasPage() {
  const { user } = useAuth()
  const { isLoaded } = useLoadScript({ googleMapsApiKey: GOOGLE_MAPS_KEY })

  const [puntos, setPuntos]   = useState([])
  const [color, setColor]     = useState('VERDE')
  const [enviando, setEnviando] = useState(false)
  const [mias, setMias]       = useState([])
  const [aprobadas, setAprobadas] = useState([])
  const [loading, setLoading] = useState(true)

  const cargarMias = useCallback(async () => {
    try {
      const data = await geozonaService.mias(user.id)
      setMias(data)
    } catch { toast.error('Error al cargar tus geozonas') }
    finally { setLoading(false) }
  }, [user?.id])

  // Geozonas ya aprobadas (de cualquier admin) — se muestran de fondo como
  // referencia mientras se dibuja una nueva, para no duplicar ni perder contexto.
  const cargarAprobadas = useCallback(() => {
    geozonaService.aprobadasFusionadas().then(setAprobadas).catch(() => {})
  }, [])

  useEffect(() => { cargarMias() }, [cargarMias])
  useEffect(() => { cargarAprobadas() }, [cargarAprobadas])

  // STOMP: cuando el Super Admin aprueba/rechaza/elimina una geozona, se refleja
  // al instante (badge de "Mis geozonas" y capa de contexto) sin recargar la página.
  useEffect(() => {
    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe('/topic/geozonas-actualizadas', () => {
          cargarMias()
          cargarAprobadas()
        })
      },
    })
    client.activate()
    return () => { client.deactivate() }
  }, [cargarMias, cargarAprobadas])

  const onMapClick = (e) => {
    setPuntos(prev => [...prev, { lat: e.latLng.lat(), lng: e.latLng.lng() }])
  }

  const deshacer = () => setPuntos(prev => prev.slice(0, -1))
  const limpiar  = () => setPuntos([])

  const enviar = async () => {
    if (puntos.length < 3) { toast.error('Marca al menos 3 puntos para formar un polígono'); return }
    setEnviando(true)
    try {
      await geozonaService.crear(user.id, color, puntos)
      toast.success('Geozona enviada al Super Admin para revisión')
      limpiar()
      cargarMias()
    } catch (e) {
      toast.error(e.response?.data || 'Error al enviar la geozona')
    } finally { setEnviando(false) }
  }

  const pathCerrado = useMemo(() => puntos, [puntos])

  if (loading) return <PageLoader />

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-ink-primary flex items-center gap-2">
          <Hexagon size={22} className="text-brand-600" /> Geozonas
        </h1>
        <p className="text-sm text-ink-secondary">
          Dibuja el contorno de una zona de tu comunidad tocando el mapa punto por punto, elige el color y envíala para revisión del Super Admin.
        </p>
      </div>

      <div className="bg-white border border-surface-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {Object.entries(COLORES).map(([key, { hex, label }]) => (
            <button key={key} onClick={() => setColor(key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors
                          ${color === key ? 'border-ink-primary' : 'border-surface-200 hover:bg-surface-100'}`}>
              <span className="w-3 h-3 rounded-full" style={{ background: hex }} />
              {label}
            </button>
          ))}
        </div>

        {isLoaded ? (
          <GoogleMap mapContainerStyle={CONTAINER} center={CUENCA} zoom={14} onClick={onMapClick}>
            {aprobadas.filter(g => g.figuras?.length > 0).map(g => (
              <Polygon
                key={`aprobada-${g.color}`}
                paths={g.figuras}
                options={{
                  strokeColor: COLORES[g.color]?.hex || '#999',
                  strokeWeight: 1.5,
                  strokeOpacity: 0.7,
                  fillColor: COLORES[g.color]?.hex || '#999',
                  fillOpacity: 0.15,
                  clickable: false,
                }}
              />
            ))}
            {puntos.map((p, i) => <Marker key={i} position={p} label={`${i + 1}`} />)}
            {puntos.length >= 2 && (
              <Polygon
                path={pathCerrado}
                options={{
                  strokeColor: COLORES[color].hex,
                  fillColor: COLORES[color].hex,
                  fillOpacity: 0.25,
                  strokeWeight: 2,
                }}
              />
            )}
          </GoogleMap>
        ) : <PageLoader />}

        <div className="flex flex-wrap gap-2">
          <button onClick={deshacer} disabled={puntos.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                       border border-surface-200 text-ink-secondary hover:bg-surface-100 disabled:opacity-40">
            <Undo2 size={14} /> Deshacer último punto
          </button>
          <button onClick={limpiar} disabled={puntos.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                       border border-surface-200 text-ink-secondary hover:bg-surface-100 disabled:opacity-40">
            <Trash2 size={14} /> Limpiar
          </button>
          <button onClick={enviar} disabled={enviando || puntos.length < 3}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg
                       bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40 ml-auto">
            <Send size={14} /> Enviar para aprobación ({puntos.length} puntos)
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink-primary">Mis geozonas</h2>
          <button onClick={cargarMias} className="flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink-primary">
            <RefreshCw size={13} /> Actualizar
          </button>
        </div>

        {mias.length === 0 && <p className="text-sm text-ink-muted">Aún no has enviado ninguna geozona.</p>}

        {mias.map(g => (
          <div key={g.id} className="bg-white border border-surface-200 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ background: COLORES[g.color]?.hex }} />
              <span className="text-sm text-ink-primary">{COLORES[g.color]?.label ?? g.color}</span>
              <span className="text-xs text-ink-muted">· {g.fechaCreacion}</span>
            </div>
            <span className={`badge border text-xs ${ESTADO_BADGE[g.estado] || ''}`}>
              {g.estado}{g.estado === 'RECHAZADA' && g.motivoRechazo ? `: ${g.motivoRechazo}` : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
