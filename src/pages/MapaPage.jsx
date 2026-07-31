import { useState, useEffect, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw, Bell, Map, Eye, EyeOff, Volume2, VolumeX, MapPin, X, Clock, Navigation, Flag } from 'lucide-react'

import MapaPrincipal from '../components/mapa/MapaPrincipal'
import { getCoordsZona } from '../components/zonas/ZonaPanel'
import { dashboardService } from '../services/dashboardService'
import { geozonaService } from '../services/geozonaService'
import { useSos } from '../context/SosContext'
import toast from 'react-hot-toast'
import { Client } from '@stomp/stompjs'

const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const WS_URL   = API_BASE.replace(/^http/, 'ws') + '/ws-stomp'
const BACKEND  = API_BASE

const ESTADO_STYLE = {
  ACTIVA:   'bg-red-50 text-red-700 border-red-200',
  ACEPTADA: 'bg-amber-50 text-amber-700 border-amber-200',
  DETENIDA: 'bg-surface-100 text-ink-muted border-surface-200',
}

export default function MapaPage() {
  const [searchParams] = useSearchParams()

  const [alertasHistoricas, setAlertasHistoricas] = useState([])
  const [zonas,      setZonas]      = useState([])
  const [geozonas,   setGeozonas]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [mostrarAlertas, setMostrarAlertas] = useState(true)
  const [mostrarZonas,   setMostrarZonas]   = useState(true)
  const [mostrarEventos, setMostrarEventos] = useState(true)
  const [eventos,        setEventos]        = useState([])
  const [zonaFiltro, setZonaFiltro] = useState('')
  const [panelVisible, setPanelVisible] = useState(true)

  // Centro dinámico que se actualiza al llegar nuevas alertas
  const [centerOverrideDyn, setCenterOverrideDyn] = useState(null)
  const prevAlertaRef = useRef(null)

  // SOS en foco: clave única (id o usuario) de la alerta seleccionada
  const [sosEnFocoKey, setSosEnFocoKey] = useState(null)
  const hasSetFromUrl = useRef(false)

  const { alertasActivas, wsConectado, sirenActiva, detenerSirena, iniciarSirena, aceptarAlerta } = useSos()

  // Centro del mapa desde URL params (cuando viene de ZonasPage o del overlay de emergencia)
  const latFromUrl  = parseFloat(searchParams.get('lat'))
  const lngFromUrl  = parseFloat(searchParams.get('lng'))
  const zoomFromUrl = parseInt(searchParams.get('zoom') || '16')
  const centerFromUrl = (!isNaN(latFromUrl) && !isNaN(lngFromUrl))
    ? { lat: latFromUrl, lng: lngFromUrl, zoom: zoomFromUrl } : null

  // Prioridad: tracking en tiempo real (SOS activo) > URL params iniciales
  const centerOverride = centerOverrideDyn || centerFromUrl

  // Resolver la alerta SOS en foco desde alertasActivas (coordenadas siempre frescas)
  const alertaSosEnFoco = sosEnFocoKey
    ? alertasActivas.find(a => (a.id ? String(a.id) : a.usuario) === sosEnFocoKey) ?? null
    : null

  // Cuando llega desde EmergencyOverlay con URL params → buscar la alerta coincidente
  useEffect(() => {
    if (hasSetFromUrl.current || isNaN(latFromUrl) || isNaN(lngFromUrl) || alertasActivas.length === 0) return
    const match = alertasActivas.find(a => {
      if (!a.latitud || !a.longitud) return false
      return Math.abs(Number(a.latitud) - latFromUrl) < 0.002 &&
             Math.abs(Number(a.longitud) - lngFromUrl) < 0.002
    })
    if (match) {
      hasSetFromUrl.current = true
      setSosEnFocoKey(match.id ? String(match.id) : match.usuario)
    }
  }, [alertasActivas, latFromUrl, lngFromUrl])

  // Auto-centrar cuando llega una nueva alerta SOS con coordenadas (sin alerta en foco)
  useEffect(() => {
    if (sosEnFocoKey) return   // ya hay una en foco, no auto-centrar
    const activas = alertasActivas.filter(a => a.latitud && a.longitud && a.estado === 'ACTIVA')
    if (activas.length === 0) return
    const ultima = activas[0]
    const key = `${ultima.id ?? ultima.usuario}-${ultima.latitud}-${ultima.longitud}`
    if (prevAlertaRef.current === key) return
    prevAlertaRef.current = key
    setCenterOverrideDyn({ lat: Number(ultima.latitud), lng: Number(ultima.longitud), zoom: 15 })
  }, [alertasActivas, sosEnFocoKey])

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const [a, z] = await Promise.all([
        dashboardService.getAlertas(zonaFiltro || undefined),
        dashboardService.getZonas(),
      ])
      setAlertasHistoricas(a)
      setZonas(z)
    } catch {
      toast.error('Error al cargar datos del mapa')
    } finally { setLoading(false); setRefreshing(false) }
  }, [zonaFiltro])

  const cargarGeozonas = useCallback(() => {
    geozonaService.aprobadasFusionadas().then(setGeozonas).catch(() => {})
  }, [])

  useEffect(() => { cargarGeozonas() }, [cargarGeozonas])

  // STOMP: cuando el super admin aprueba/elimina una geozona, se ve al instante
  // en el mapa sin necesidad de recargar la página.
  useEffect(() => {
    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 5000,
      onConnect: () => {
        client.subscribe('/topic/geozonas-actualizadas', () => cargarGeozonas())
      },
    })
    client.activate()
    return () => { client.deactivate() }
  }, [cargarGeozonas])

  const cargarEventos = useCallback(() => {
    fetch(`${BACKEND}/api/eventos/aprobados`)
      .then(r => r.json())
      .then(data => setEventos(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [])

  useEffect(() => { cargarEventos() }, [cargarEventos])

  useEffect(() => { cargar(true) }, [cargar])
  useEffect(() => {
    const id = setInterval(() => cargar(false), 60_000)
    return () => clearInterval(id)
  }, [cargar])

  const alertasFiltradas = mostrarAlertas
    ? alertasHistoricas.filter(a => !zonaFiltro || a.zona === zonaFiltro)
    : []
  const zonasFiltradas = mostrarZonas ? zonas : []

  const alertasRTMapa = alertasActivas.filter(a =>
    a.latitud && a.longitud && (!zonaFiltro || a.zona === zonaFiltro)
  )

  const alertasPanel = alertasActivas.filter(a => !zonaFiltro || a.zona === zonaFiltro)

  // "Ver mapa" desde el panel lateral: focaliza la alerta Y centra el mapa
  const handleVerMapa = (alerta) => {
    const key = alerta.id ? String(alerta.id) : alerta.usuario
    setSosEnFocoKey(key)
    if (alerta.latitud && alerta.longitud) {
      setCenterOverrideDyn({ lat: Number(alerta.latitud), lng: Number(alerta.longitud), zoom: 17 })
    }
  }

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-8rem)]">
      {/* Barra de controles */}
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <button onClick={() => setMostrarAlertas(v => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
                  ${mostrarAlertas
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-white border-surface-200 text-ink-muted'}`}>
          {mostrarAlertas ? <Eye size={13} /> : <EyeOff size={13} />}
          <Bell size={13} />
          Históricas ({alertasHistoricas.length})
        </button>

        <button onClick={() => setMostrarZonas(v => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
                  ${mostrarZonas
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-white border-surface-200 text-ink-muted'}`}>
          {mostrarZonas ? <Eye size={13} /> : <EyeOff size={13} />}
          <Map size={13} />
          Zonas ({zonas.length})
        </button>

        <button onClick={() => setMostrarEventos(v => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
                  ${mostrarEventos
                    ? 'bg-orange-50 border-orange-200 text-orange-700'
                    : 'bg-white border-surface-200 text-ink-muted'}`}>
          {mostrarEventos ? <Eye size={13} /> : <EyeOff size={13} />}
          <Flag size={13} />
          Eventos ({eventos.length})
        </button>

        <select
          value={zonaFiltro}
          onChange={e => {
            const nombre = e.target.value
            setZonaFiltro(nombre)
            if (nombre) {
              const zona = zonas.find(z => z.nombre === nombre)
              const coords = zona ? getCoordsZona(zona) : null
              if (coords) setCenterOverrideDyn({ lat: coords.lat, lng: coords.lng, zoom: 14 })
            }
          }}
          className="input py-1.5 text-xs w-40">
          <option value="">Todas las zonas</option>
          {zonas.map(z => <option key={z.id} value={z.nombre}>{z.nombre}</option>)}
        </select>

        <button
          onClick={() => sirenActiva ? detenerSirena() : iniciarSirena()}
          title={sirenActiva ? 'Silenciar sirena' : 'Activar sirena de prueba'}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
            ${sirenActiva
              ? 'bg-red-50 border-red-200 text-red-700 animate-pulse'
              : 'bg-white border-surface-200 text-ink-muted'}`}>
          {sirenActiva ? <Volume2 size={13} /> : <VolumeX size={13} />}
          {sirenActiva ? 'Sirena activa' : 'Silencio'}
        </button>

        <span className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border font-medium
          ${wsConectado
            ? 'bg-brand-50 border-brand-200 text-brand-700'
            : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${wsConectado ? 'bg-brand-500 animate-pulse' : 'bg-amber-500'}`} />
          {wsConectado ? 'Tiempo real' : 'Modo manual'}
        </span>


        <button onClick={() => cargar(false)} disabled={refreshing} className="btn-secondary ml-auto text-xs py-1.5">
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Leyenda */}
      <div className="flex items-center gap-4 text-xs text-ink-secondary shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-400 border border-red-300" />
          SOS histórica
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full bg-red-600 border-2 border-red-800 animate-pulse" />
          SOS activa ahora
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-blue-500 border border-blue-300" />
          Zona
        </div>
        <div className="flex items-center gap-1.5">
          <img src="/icons/ic_homicidio.png" className="w-4 h-4 rounded-full" alt="" />
          <img src="/icons/ic_ataque_armado.png" className="w-4 h-4 rounded-full" alt="" />
          <img src="/icons/ic_localidades_criminales.png" className="w-4 h-4 rounded-full" alt="" />
          Eventos
        </div>
        {!loading && (
          <span className="ml-auto text-ink-muted">
            {alertasFiltradas.filter(a => a.latitud && a.longitud).length} hist.
            · {alertasRTMapa.length} activas
            · {zonasFiltradas.filter(z => z.latitud && z.longitud).length} zonas
          </span>
        )}
      </div>

      {/* Contenido: mapa + panel lateral */}
      <div className="flex gap-3 flex-1 min-h-0">
        {/* Panel lateral de alertas SOS activas */}
        {alertasPanel.length > 0 && panelVisible && (
          <div className="w-72 shrink-0 flex flex-col bg-white border border-surface-200 rounded-xl shadow-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-surface-100 bg-red-50">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <p className="text-xs font-semibold text-red-700">Alertas SOS activas</p>
              </div>
              <button onClick={() => setPanelVisible(false)}
                      className="w-6 h-6 rounded-full hover:bg-red-100 flex items-center justify-center">
                <X size={12} className="text-red-500" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 divide-y divide-surface-100">
              {alertasPanel.map((alerta, idx) => (
                <div key={alerta.id ?? `${alerta.usuario}-${idx}`}
                     className="px-4 py-3 hover:bg-surface-50 transition-colors">
                  {/* Avatar + nombre */}
                  <div className="flex items-start gap-2.5">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                      ${alerta.estado === 'ACTIVA' ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                      {(alerta.usuario || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink-primary truncate">{alerta.usuario}</p>
                      <p className="text-xs text-ink-secondary truncate">{alerta.zona}</p>
                    </div>
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border shrink-0
                      ${ESTADO_STYLE[alerta.estado] || ESTADO_STYLE.DETENIDA}`}>
                      {alerta.estado}
                    </span>
                  </div>

                  {/* Hora */}
                  {alerta.fechaFormateada && (
                    <div className="flex items-center gap-1 mt-1.5 text-[11px] text-ink-muted">
                      <Clock size={10} />
                      {alerta.fechaFormateada}
                    </div>
                  )}

                  {/* Coordenadas */}
                  {alerta.latitud && alerta.longitud ? (
                    <p className="text-[10px] text-ink-muted mt-0.5 font-mono">
                      {Number(alerta.latitud).toFixed(5)}, {Number(alerta.longitud).toFixed(5)}
                    </p>
                  ) : (
                    <p className="text-[10px] text-ink-muted mt-0.5 italic">Sin coordenadas GPS</p>
                  )}

                  {/* Acciones */}
                  <div className="flex gap-1.5 mt-2">
                    {alerta.latitud && alerta.longitud && (
                      <button
                        onClick={() => handleVerMapa(alerta)}
                        className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg
                                   border transition-colors font-medium
                                   ${sosEnFocoKey === (alerta.id ? String(alerta.id) : alerta.usuario)
                                     ? 'bg-red-600 border-red-700 text-white'
                                     : 'bg-brand-50 border-brand-200 text-brand-700 hover:bg-brand-100'}`}>
                        <Navigation size={10} />
                        Ver mapa
                      </button>
                    )}
                    {alerta.estado === 'ACTIVA' && alerta.id && (
                      <button
                        onClick={() => aceptarAlerta(alerta.id)}
                        className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg
                                   bg-amber-50 border border-amber-200 text-amber-700
                                   hover:bg-amber-100 transition-colors font-medium">
                        Aceptar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mapa */}
        <div className="flex-1 min-w-0 min-h-0">
          {loading ? (
            <div className="h-full flex items-center justify-center bg-white border border-surface-200 rounded-xl">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-ink-secondary">Cargando datos del mapa…</p>
              </div>
            </div>
          ) : (
            <MapaPrincipal
              alertas={alertasFiltradas}
              zonas={zonasFiltradas}
              geozonas={geozonas}
              alertasRealTime={alertasRTMapa}
              centerOverride={centerOverride}
              alturaClase="h-full"
              alertaSosEnFoco={alertaSosEnFoco}
              eventos={mostrarEventos ? eventos : []}
              onRefrescarEventos={cargarEventos}
            />
          )}
        </div>
      </div>
    </div>
  )
}
