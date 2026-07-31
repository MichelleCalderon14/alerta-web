import { useState, useCallback, useEffect, useRef } from 'react'
import { useLoadScript, GoogleMap, Marker, InfoWindow, Polygon } from '@react-google-maps/api'
import { AlertTriangle, RefreshCw, MapPin, ExternalLink, Key, X, Layers } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

// ─── Estilo claro profesional para el mapa ──────────────────────────────────
const MAP_STYLE = [
  { featureType: 'poi',     stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road',             elementType: 'geometry',        stylers: [{ color: '#eef0f3' }] },
  { featureType: 'road',             elementType: 'labels.text.fill',stylers: [{ color: '#8a94a6' }] },
  { featureType: 'road.highway',     elementType: 'geometry',        stylers: [{ color: '#dde3eb' }] },
  { featureType: 'water',            elementType: 'geometry',        stylers: [{ color: '#b3d4f5' }] },
  { featureType: 'landscape',        elementType: 'geometry',        stylers: [{ color: '#f5f7fa' }] },
  { featureType: 'administrative',   elementType: 'geometry.stroke', stylers: [{ color: '#c5cdd8' }] },
  { featureType: 'administrative',   elementType: 'labels.text.fill',stylers: [{ color: '#6b7280' }] },
]

const CONTAINER = { width: '100%', height: '100%' }
const CUENCA    = { lat: -2.9001, lng: -79.0059 }

const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')

const GEOZONA_COLOR = { VERDE: '#2E7D32', NARANJA: '#FF6F00', ROJO: '#F44336', NEGRO: '#000000' }

// ─── Icono SVG para alerta SOS en tiempo real (pulsante) ────────────────────
function iconoSosRealTime() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="18" fill="#ef4444" opacity="0.2"/>
      <circle cx="20" cy="20" r="12" fill="#ef4444" opacity="0.5"/>
      <circle cx="20" cy="20" r="7"  fill="#ef4444"/>
      <circle cx="20" cy="20" r="3"  fill="#ffffff"/>
    </svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

function iconoSosHistorico() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="11" fill="#f87171" opacity="0.4"/>
      <circle cx="14" cy="14" r="7"  fill="#ef4444"/>
      <circle cx="14" cy="14" r="3"  fill="#ffffff"/>
    </svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

function iconoZona(activa = false) {
  const color = activa ? '#15803d' : '#2563eb'
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="16" fill="${color}" opacity="0.15"/>
      <circle cx="18" cy="18" r="10" fill="${color}" opacity="0.7"/>
      <circle cx="18" cy="18" r="5"  fill="#ffffff"/>
    </svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

// ─── Categorías de eventos comunitarios ───────────────────────────────────────
const CATEGORIAS_EVENTO = {
  HOMICIDIO:              { label: 'Homicidio / Sicariato',    color: '#F44336', esRojo: true,  prioridad: 1, icon: '/icons/ic_homicidio.png' },
  ATAQUE_ARMADO:          { label: 'Ataque armado',            color: '#F44336', esRojo: true,  prioridad: 2, icon: '/icons/ic_ataque_armado.png' },
  PRODUCCION_NARCOTICOS:  { label: 'Producción de narcóticos', color: '#F44336', esRojo: true,  prioridad: 3, icon: '/icons/ic_produccion_narcoticos.png' },
  LOCALIDADES_CRIMINALES: { label: 'Localidades criminales',   color: '#E6A817', esRojo: false, prioridad: 4, icon: '/icons/ic_localidades_criminales.png' },
  MARCADORES_CRIMINALES:  { label: 'Marcadores criminales',    color: '#E6A817', esRojo: false, prioridad: 5, icon: '/icons/ic_marcadores_criminales.png' },
  OPERATIVOS_FFOO:        { label: 'Operativos FFOO',          color: '#1565C0', esRojo: false, prioridad: 6, icon: '/icons/ic_operativos_ffoo.png' },
  // Categorías reportadas por ciudadanos
  ROBO:      { label: 'Robo',                     color: '#F97316', esRojo: false, prioridad: 7, icon: '/icons/ic_robo.png' },
  DROGAS:    { label: 'Venta de estupefacientes', color: '#F97316', esRojo: false, prioridad: 7, icon: '/icons/ic_venta_de_estupefacientes.png' },
  SECUESTRO: { label: 'Secuestro',                color: '#F44336', esRojo: true,  prioridad: 2, icon: '/icons/ic_secuestro.png' },
  VIOLENCIA: { label: 'Violencia / Agresiones',   color: '#F97316', esRojo: false, prioridad: 7, icon: '/icons/ic_violencia.png' },
  PANDILLAS: { label: 'Pandillas',                color: '#E6A817', esRojo: false, prioridad: 7, icon: '/icons/ic_pandillas.png' },
  // Legacy — evitan crash si existen en la BD
  ACCIDENTE: { label: 'Accidente grave',          color: '#6B7280', esRojo: false, prioridad: 8, icon: '/icons/ic_operativos_ffoo.png' },
  OTRO:      { label: 'Otro',                     color: '#6B7280', esRojo: false, prioridad: 8, icon: '/icons/ic_marcadores_criminales.png' },
}
function getCatEvento(cat) { return CATEGORIAS_EVENTO[cat] ?? CATEGORIAS_EVENTO.MARCADORES_CRIMINALES }
function masUrgente(grupo) {
  return grupo.reduce((a, b) =>
    getCatEvento(a.categoria).prioridad <= getCatEvento(b.categoria).prioridad ? a : b
  )
}

// ─── Agrupar eventos por coordenada (~11 m) ───────────────────────────────────
function groupEventos(eventos) {
  const map = new Map()
  for (const e of eventos) {
    const key = `${Number(e.latitud).toFixed(4)},${Number(e.longitud).toFixed(4)}`
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(e)
  }
  return Array.from(map.values())
}

// ─── Fallbacks ───────────────────────────────────────────────────────────────

function FallbackSinKey({ alertas, zonas, alturaClase }) {
  return (
    <div className={`${alturaClase} flex flex-col items-center justify-center
                     bg-white border border-surface-200 rounded-xl gap-4 p-8`}>
      <Key size={40} className="text-ink-muted" />
      <div className="text-center max-w-sm">
        <p className="font-semibold text-ink-primary text-lg">Google Maps no configurado</p>
        <p className="text-sm text-ink-secondary mt-2">
          Agrega tu API Key en el archivo <code className="text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">.env</code>
        </p>
        <code className="block mt-3 text-xs bg-surface-50 border border-surface-200 px-4 py-2.5 rounded-lg text-brand-700 text-left">
          VITE_GOOGLE_MAPS_API_KEY=AIzaSy...
        </code>
        <p className="text-xs text-ink-muted mt-4">
          {alertas.length} alertas · {zonas.length} zonas (sin coordenadas en mapa)
        </p>
      </div>
    </div>
  )
}

function FallbackAuthError({ apiKey, alturaClase }) {
  const keyCorta = apiKey ? `${apiKey.slice(0, 8)}...${apiKey.slice(-4)}` : '—'
  return (
    <div className={`${alturaClase} flex flex-col items-center justify-center
                     bg-white border border-red-200 rounded-xl gap-4 p-8`}>
      <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
        <AlertTriangle size={28} className="text-red-600" />
      </div>
      <div className="text-center max-w-md">
        <p className="font-semibold text-red-700 text-lg">Clave de API rechazada</p>
        <p className="text-sm text-ink-secondary mt-2">
          Google rechazó la clave <code className="text-amber-700 bg-amber-50 px-1 rounded">{keyCorta}</code>.
          Esto ocurre cuando la clave tiene restricciones de <strong>Android app</strong> y se usa en un browser.
        </p>
        <div className="mt-5 text-left bg-surface-50 border border-surface-200 rounded-lg p-4 text-xs space-y-2">
          <p className="font-semibold text-ink-primary mb-3">Cómo crear una clave Web:</p>
          {[
            <>Abre <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="text-brand-700 hover:underline inline-flex items-center gap-1">Google Cloud Console → Credenciales <ExternalLink size={10} /></a></>,
            <>Clic en <strong>+ Crear credencial</strong> → <strong>Clave de API</strong></>,
            <>En <em>Restricciones de aplicación</em> elige <strong>Sitios web HTTP</strong> y agrega: <code className="block bg-white border border-surface-200 rounded px-2 py-1 mt-1 text-brand-700">http://localhost:3000/*</code></>,
            <>En <em>Restricciones de API</em>, selecciona solo <strong>Maps JavaScript API</strong></>,
            <>Copia la clave y ponla en <code className="text-brand-700">.env</code></>,
            <>Reinicia Vite: <code className="text-amber-700">npm run dev</code></>,
          ].map((step, i) => (
            <div key={i} className="flex gap-2">
              <span className="text-brand-600 font-bold shrink-0">{i + 1}.</span>
              <span className="text-ink-secondary">{step}</span>
            </div>
          ))}
        </div>
        <button onClick={() => window.location.reload()} className="btn-secondary mt-4 text-xs">
          <RefreshCw size={12} /> Reintentar
        </button>
      </div>
    </div>
  )
}

function FallbackNetworkError({ alturaClase }) {
  return (
    <div className={`${alturaClase} flex flex-col items-center justify-center
                     bg-white border border-amber-200 rounded-xl gap-4 p-8`}>
      <AlertTriangle size={36} className="text-amber-600" />
      <div className="text-center max-w-sm">
        <p className="font-semibold text-amber-700 text-lg">Error de red</p>
        <p className="text-sm text-ink-secondary mt-2">
          No se pudo cargar Google Maps. Verifica tu conexión a Internet.
        </p>
        <button onClick={() => window.location.reload()} className="btn-secondary mt-4 text-sm">
          <RefreshCw size={14} /> Reintentar
        </button>
      </div>
    </div>
  )
}

function FallbackCargando({ alertas, zonas, alturaClase }) {
  return (
    <div className={`${alturaClase} flex flex-col items-center justify-center
                     bg-white border border-surface-200 rounded-xl gap-4`}>
      <div className="relative">
        <MapPin size={32} className="text-brand-500" />
        <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-brand-500 animate-ping" />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-ink-secondary">Cargando Google Maps…</p>
        <p className="text-xs text-ink-muted mt-1">{alertas.length} alertas · {zonas.length} zonas</p>
      </div>
      <div className="flex gap-1 mt-1">
        {[0,1,2].map(i => (
          <div key={i} className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce"
               style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
      </div>
    </div>
  )
}

// ─── Componente principal ────────────────────────────────────────────────────

/**
 * @param alertas         Alertas históricas (array)
 * @param zonas           Zonas (array)
 * @param alertasRealTime Alertas en tiempo real recibidas por WebSocket (array)
 * @param centerOverride  { lat, lng, zoom } — centrar mapa en zona seleccionada
 * @param alturaClase     Clase CSS para la altura del contenedor
 */
export default function MapaPrincipal({
  alertas            = [],
  zonas              = [],
  geozonas           = [],
  alertasRealTime    = [],
  centerOverride     = null,
  alturaClase        = 'h-full',
  alertaSosEnFoco    = null,
  eventos            = [],
  onRefrescarEventos = null,  // callback para recargar eventos tras crear grupo
}) {
  const { user } = useAuth()
  const [selected,      setSelected]      = useState(null)
  const [mapRef,        setMapRef]        = useState(null)
  const [authError,     setAuthError]     = useState(false)
  const [direccion,     setDireccion]     = useState('')
  const [pulso,         setPulso]         = useState(false)

  // ── Modo agrupación ──────────────────────────────────────────────────────
  const [modoGrupo,     setModoGrupo]     = useState(false)
  const [selGrupo,      setSelGrupo]      = useState(new Set())   // ids seleccionados
  const [modalGrupo,    setModalGrupo]    = useState(false)

  // Parpadeo para marcadores rojos (alterna tamaño cada 650 ms)
  useEffect(() => {
    const t = setInterval(() => setPulso(p => !p), 650)
    return () => clearInterval(t)
  }, [])
  const prevCenter      = useRef(null)
  const prevFocoKey     = useRef(null)   // detectar cambio de alerta en foco

  // Geocodificación inversa: funciona para alerta histórica Y para alerta SOS en tiempo real
  useEffect(() => {
    const data = selected?.data
    if (!data) { setDireccion(''); return }
    const lat = data.latitud ?? data.lat
    const lng = data.longitud ?? data.lng
    if (!lat || !lng) { setDireccion(''); return }
    if (!window.google?.maps?.Geocoder) return
    setDireccion('Obteniendo dirección…')
    const geocoder = new window.google.maps.Geocoder()
    geocoder.geocode(
      { location: { lat: Number(lat), lng: Number(lng) } },
      (results, status) => {
        if (status === 'OK' && results?.[0]) setDireccion(results[0].formatted_address)
        else setDireccion('')
      }
    )
  }, [selected])

  // Cuando cambia la alerta en foco → abrir su InfoWindow automáticamente
  useEffect(() => {
    if (!alertaSosEnFoco) return
    const focoKey = alertaSosEnFoco.id
      ? String(alertaSosEnFoco.id)
      : alertaSosEnFoco.usuario
    if (prevFocoKey.current === focoKey) return   // misma alerta, no re-abrir
    prevFocoKey.current = focoKey
    setSelected({ type: 'alertaRT', data: alertaSosEnFoco })
  }, [alertaSosEnFoco])

  const apiKey  = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim()
  const keyValida = apiKey && apiKey !== 'TU_API_KEY_DE_GOOGLE_MAPS' && apiKey !== 'test'

  useEffect(() => {
    window.gm_authFailure = () => setAuthError(true)
    return () => { delete window.gm_authFailure }
  }, [])

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: keyValida ? apiKey : '',
    preventGoogleFontsLoading: true,
  })

  const onLoad = useCallback(map => setMapRef(map), [])

  // Centrar en zona cuando cambia centerOverride
  useEffect(() => {
    if (!mapRef || !centerOverride) return
    const key = `${centerOverride.lat},${centerOverride.lng}`
    if (prevCenter.current === key) return
    prevCenter.current = key
    mapRef.panTo({ lat: centerOverride.lat, lng: centerOverride.lng })
    mapRef.setZoom(centerOverride.zoom || 14)
  }, [mapRef, centerOverride])

  // (la auto-apertura del InfoWindow ahora la maneja el efecto de alertaSosEnFoco)

  if (!keyValida)   return <FallbackSinKey alertas={alertas} zonas={zonas} alturaClase={alturaClase} />
  if (authError)    return <FallbackAuthError apiKey={apiKey} alturaClase={alturaClase} />
  if (loadError)    return <FallbackNetworkError alturaClase={alturaClase} />
  if (!isLoaded)    return <FallbackCargando alertas={alertas} zonas={zonas} alturaClase={alturaClase} />

  const eventosIndividuales = eventos.filter(e => !e.esGrupo && !e.grupoId)
  const esSA = user?.rol === 'SUPER_ADMIN'

  // Cuántos grupos SA y cuántos individuales están seleccionados
  const selArray      = eventos.filter(e => selGrupo.has(e.id))
  const selGruposSA   = selArray.filter(e => e.esGrupo === true)
  const selIndividuales = selArray.filter(e => !e.esGrupo && !e.grupoId)
  // Acción posible:
  // - 1 grupo + ≥1 individual  → "Añadir a grupo existente"
  // - ≥2 individuales (sin grupos) → "Crear grupo nuevo"
  const puedeAgregarAGrupo = selGruposSA.length === 1 && selIndividuales.length >= 1
  const puedeCrearGrupo    = selGruposSA.length === 0  && selIndividuales.length >= 2
  const accionDisponible   = puedeAgregarAGrupo || puedeCrearGrupo

  const activarModoGrupo = () => {
    setModoGrupo(true)
    setSelected(null)
    setSelGrupo(new Set())
  }
  const cancelarModoGrupo = () => {
    setModoGrupo(false)
    setSelGrupo(new Set())
  }

  return (
    <div className={`${alturaClase} rounded-xl overflow-hidden border border-surface-200 shadow-card relative`}>

      {/* ── Botón flotante modo agrupación (solo SA) ── */}
      {esSA && !modoGrupo && eventosIndividuales.length >= 2 && (
        <button
          onClick={activarModoGrupo}
          className="absolute top-3 right-14 z-10 flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-300 text-blue-700 text-xs font-semibold rounded-lg shadow-md hover:bg-blue-50 transition-colors"
          title="Selecciona eventos en el mapa para agruparlos"
        >
          <Layers size={14} /> Agrupar eventos
        </button>
      )}

      {/* ── Panel flotante modo agrupación activo ── */}
      {modoGrupo && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-white border border-blue-300 rounded-xl px-4 py-2 shadow-lg max-w-[90%]">
          <Layers size={16} className="text-blue-600 shrink-0" />
          <span className="text-sm font-semibold text-blue-700 whitespace-nowrap">
            {selGrupo.size === 0
              ? 'Toca eventos para seleccionarlos'
              : puedeAgregarAGrupo
                ? `Añadir ${selIndividuales.length} evento${selIndividuales.length !== 1 ? 's' : ''} al grupo seleccionado`
                : `${selIndividuales.length} evento${selIndividuales.length !== 1 ? 's' : ''} seleccionado${selIndividuales.length !== 1 ? 's' : ''}`}
          </span>
          {accionDisponible && (
            <button
              onClick={() => setModalGrupo(true)}
              className={`px-3 py-1 text-white text-xs font-semibold rounded-lg whitespace-nowrap ${puedeAgregarAGrupo ? 'bg-orange-500 hover:bg-orange-600' : 'bg-blue-600 hover:bg-blue-700'}`}>
              {puedeAgregarAGrupo ? 'Añadir al grupo' : 'Crear grupo'}
            </button>
          )}
          <button onClick={cancelarModoGrupo}
            className="ml-1 text-ink-muted hover:text-red-500 text-sm leading-none shrink-0">✕</button>
        </div>
      )}

      <GoogleMap
        mapContainerStyle={CONTAINER}
        center={CUENCA}
        zoom={12}
        onLoad={onLoad}
        options={{
          styles:            MAP_STYLE,
          disableDefaultUI:  false,
          zoomControl:       true,
          mapTypeControl:    false,
          streetViewControl: false,
          fullscreenControl: true,
        }}
      >
        {/* ── Alertas históricas ── */}
        {alertas
          .filter(a => a.latitud && a.longitud)
          .map(a => (
            <Marker
              key={a.id}
              position={{ lat: Number(a.latitud), lng: Number(a.longitud) }}
              onClick={() => setSelected({ type: 'alerta', data: a })}
              icon={{
                url:        iconoSosHistorico(),
                scaledSize: new window.google.maps.Size(28, 28),
                anchor:     new window.google.maps.Point(14, 14),
              }}
              zIndex={10}
            />
          ))}

        {/* ── Alerta SOS en foco: UN único marcador pulsante (la seleccionada) ── */}
        {alertaSosEnFoco && alertaSosEnFoco.latitud && alertaSosEnFoco.longitud &&
         alertaSosEnFoco.tipoAlerta !== 'DETENER' && (
          <Marker
            key={`sos-foco-${alertaSosEnFoco.id ?? alertaSosEnFoco.usuario}`}
            position={{ lat: Number(alertaSosEnFoco.latitud), lng: Number(alertaSosEnFoco.longitud) }}
            onClick={() => setSelected({ type: 'alertaRT', data: alertaSosEnFoco })}
            icon={{
              url:        iconoSosRealTime(),
              scaledSize: new window.google.maps.Size(48, 48),
              anchor:     new window.google.maps.Point(24, 24),
            }}
            zIndex={200}
          />
        )}

        {/* ── Geozonas (verde/naranja/rojo) — ya fusionadas por color en el backend:
              las que se tocan/solapan llegan como una sola figura continua, así el
              borde solo marca el contorno exterior real, nunca una costura interna ── */}
        {geozonas
          .filter(g => g.figuras?.length > 0)
          .map(g => (
            <Polygon
              key={`geozona-${g.color}`}
              paths={g.figuras}
              options={{
                strokeColor: GEOZONA_COLOR[g.color] || '#999',
                strokeWeight: 2,
                fillColor:   GEOZONA_COLOR[g.color] || '#999',
                fillOpacity: 0.28,
                clickable: false,
              }}
            />
          ))}

        {/* ── Marcadores de zonas ── */}
        {zonas
          .filter(z => z.latitud && z.longitud)
          .map(z => (
            <Marker
              key={`zona-${z.id}`}
              position={{ lat: Number(z.latitud), lng: Number(z.longitud) }}
              onClick={() => {
                setSelected({ type: 'zona', data: z })
                mapRef?.panTo({ lat: Number(z.latitud), lng: Number(z.longitud) })
                mapRef?.setZoom(14)
              }}
              icon={{
                url:        iconoZona(false),
                scaledSize: new window.google.maps.Size(36, 36),
                anchor:     new window.google.maps.Point(18, 18),
              }}
              zIndex={5}
            />
          ))}

        {/* ── Eventos comunitarios (PNG real, agrupados, rojo parpadea) ── */}
        {groupEventos(eventos.filter(e => e.latitud && e.longitud))
          .map(grupo => {
            const principal  = masUrgente(grupo)
            const cat        = getCatEvento(principal.categoria)
            const tamNormal  = 72
            const esGrupoSA  = principal.esGrupo === true
            const esSub      = !!principal.grupoId
            const esSel      = modoGrupo && selGrupo.has(principal.id)
            // En modo agrupación: grupos SA también son seleccionables (para añadir eventos a ellos)
            // Sub-eventos NO son seleccionables (ya están en un grupo)
            const selectable = modoGrupo && !esSub
            const tam = esSel ? (esGrupoSA ? 100 : 90)
              : selectable && !esGrupoSA ? 58
              : esGrupoSA ? 86
              : (cat.esRojo ? (pulso ? tamNormal + 14 : tamNormal) : tamNormal)
            const anchor = Math.round(tam / 2)
            return (
              <Marker
                key={`ev-g-${principal.id}`}
                position={{ lat: Number(principal.latitud), lng: Number(principal.longitud) }}
                onClick={() => {
                  if (selectable) {
                    setSelGrupo(prev => {
                      const next = new Set(prev)
                      if (next.has(principal.id)) { next.delete(principal.id) } else { next.add(principal.id) }
                      return next
                    })
                  } else if (esGrupoSA) {
                    setSelected({ type: 'grupoSA', data: principal, subEventos: null })
                    fetch(`${API_BASE}/api/eventos/grupo/${principal.id}`)
                      .then(r => r.json())
                      .then(subs => setSelected(prev =>
                        prev?.data?.id === principal.id ? { ...prev, subEventos: subs } : prev
                      ))
                      .catch(() => {})
                  } else {
                    setSelected({ type: 'eventos', data: grupo })
                  }
                }}
                icon={{
                  url:        cat.icon,
                  scaledSize: new window.google.maps.Size(tam, tam),
                  anchor:     new window.google.maps.Point(anchor, anchor),
                }}
                zIndex={esSel ? 50 : esGrupoSA ? 30 : 20}
                opacity={modoGrupo && !selectable && !esGrupoSA ? 0.4 : 1}
              />
            )
          })}

        {/* ── Anillos de selección para eventos en modo agrupación ── */}
        {modoGrupo && eventos.filter(e => e.latitud && e.longitud && selGrupo.has(e.id)).map(e => {
          const esGrp = e.esGrupo === true
          const color = esGrp ? '#f97316' : '#6366f1'
          const sz    = esGrp ? 120 : 110
          const half  = sz / 2
          const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">
            <circle cx="${half}" cy="${half}" r="${half - 2}" fill="${color}" opacity="0.15"/>
            <circle cx="${half}" cy="${half}" r="${half - 4}" fill="none" stroke="${color}" stroke-width="5"/>
            <circle cx="${sz * 0.78}" cy="${sz * 0.22}" r="${sz * 0.13}" fill="${color}"/>
            <text x="${sz * 0.78}" y="${sz * 0.27}" font-family="Arial" font-size="${sz * 0.14}" font-weight="bold" fill="white" text-anchor="middle">${esGrp ? '+' : String.fromCharCode(10003)}</text>
          </svg>`
          return (
            <Marker
              key={`sel-ring-${e.id}`}
              position={{ lat: Number(e.latitud), lng: Number(e.longitud) }}
              clickable={false}
              icon={{
                url:        `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
                scaledSize: new window.google.maps.Size(sz, sz),
                anchor:     new window.google.maps.Point(half, half),
              }}
              zIndex={49}
            />
          )
        })}

        {/* ── InfoWindow ── */}
        {selected && ((selected.type === 'eventos' ? selected.data[0]?.latitud : selected.data?.latitud)) && (
          <InfoWindow
            position={{
              lat: Number(selected.type === 'eventos' ? selected.data[0].latitud : selected.data.latitud),
              lng: Number(selected.type === 'eventos' ? selected.data[0].longitud : selected.data.longitud),
            }}
            onCloseClick={() => setSelected(null)}
            options={{
              pixelOffset: new window.google.maps.Size(0, ['eventos','grupoSA'].includes(selected.type) ? -58 : -10),
              maxWidth: selected.type === 'grupoSA' ? 360 : selected.type === 'eventos' ? 340 : 280,
            }}
          >
            <div style={{
              background: '#ffffff',
              color: '#1e293b',
              padding: selected.type === 'eventos' || selected.type === 'grupoSA' ? '0' : '14px 16px',
              borderRadius: '12px',
              width: selected.type === 'eventos' ? '320px' : selected.type === 'grupoSA' ? 'auto' : '240px',
              fontFamily: 'Inter, system-ui, sans-serif',
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
              overflow: selected.type === 'grupoSA' ? 'visible' : 'hidden',
            }}>
              {selected.type === 'alertaRT' ? (
                <>
                  {/* Header urgente */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444',
                                  boxShadow: '0 0 0 3px rgba(239,68,68,0.3)', flexShrink: 0 }} />
                    <p style={{ fontWeight: 800, fontSize: 14, color: '#dc2626', margin: 0 }}>
                      🚨 ALERTA SOS — EN VIVO
                    </p>
                  </div>

                  {/* Datos del usuario */}
                  <InfoRow label="👤 Usuario" value={selected.data.usuario} />
                  <InfoRow label="📍 Zona"    value={selected.data.zona} />
                  {selected.data.tipoAlerta && selected.data.tipoAlerta !== 'SOS' && (
                    <InfoRow label="⚠️ Tipo" value={selected.data.tipoAlerta} />
                  )}

                  {/* Coordenadas exactas */}
                  {selected.data.latitud && selected.data.longitud && (
                    <div style={{ marginTop: 8, padding: '6px 8px',
                                  background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6 }}>
                      <p style={{ fontSize: 10, color: '#9f1239', marginBottom: 2, fontWeight: 600 }}>
                        📌 Coordenadas exactas
                      </p>
                      <p style={{ fontSize: 11, fontFamily: 'monospace', color: '#1e293b', margin: 0 }}>
                        {Number(selected.data.latitud).toFixed(6)},&nbsp;
                        {Number(selected.data.longitud).toFixed(6)}
                      </p>
                    </div>
                  )}

                  {/* Dirección geocodificada (calles cercanas) */}
                  {direccion && (
                    <div style={{ marginTop: 8, padding: '6px 8px',
                                  background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6 }}>
                      <p style={{ fontSize: 10, color: '#166534', marginBottom: 2, fontWeight: 600 }}>
                        🗺 Calles cercanas
                      </p>
                      <p style={{ fontSize: 11, color: '#1e293b', margin: 0, fontWeight: 500 }}>
                        {direccion}
                      </p>
                    </div>
                  )}
                  {!direccion && selected.data.latitud && (
                    <p style={{ fontSize: 10, color: '#94a3b8', marginTop: 6, fontStyle: 'italic' }}>
                      Obteniendo calles cercanas…
                    </p>
                  )}

                  {/* Hora */}
                  {selected.data.fechaFormateada && (
                    <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 8,
                                borderTop: '1px solid #e2e8f0', paddingTop: 8, margin: '8px 0 0' }}>
                      🕐 {selected.data.fechaFormateada}
                    </p>
                  )}
                </>
              ) : selected.type === 'alerta' ? (
                <>
                  <p style={{ fontWeight: 700, marginBottom: 4, fontSize: 13, color: '#dc2626' }}>
                    📍 Punto donde se activó la alerta
                  </p>
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6,
                                padding: '4px 8px', marginBottom: 10, fontSize: 11, color: '#991b1b' }}>
                    Registro histórico de zona insegura
                  </div>
                  <InfoRow label="Usuario" value={selected.data.usuario} />
                  <InfoRow label="Zona"    value={selected.data.zona} />
                  {selected.data.tipoAlerta && selected.data.tipoAlerta !== 'SOS' && (
                    <InfoRow label="Tipo" value={selected.data.tipoAlerta} />
                  )}
                  {direccion && (
                    <div style={{ marginTop: 8, borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                      <p style={{ fontSize: 10, color: '#94a3b8', marginBottom: 2 }}>Dirección aproximada</p>
                      <p style={{ fontSize: 11, color: '#1e293b', fontWeight: 500 }}>{direccion}</p>
                    </div>
                  )}
                  {selected.data.fecha && (
                    <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 8,
                                borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                      {selected.data.fecha}
                    </p>
                  )}
                </>
              ) : selected.type === 'grupoSA' ? (
                <GrupoSACard grupoEvento={selected.data} subEventos={selected.subEventos} />
              ) : selected.type === 'eventos' ? (
                <GrupoEventosCard eventos={selected.data} />
              ) : (
                <>
                  <p style={{ fontWeight: 700, marginBottom: 8, color: '#145632', fontSize: 13 }}>
                    🏙️ {selected.data.nombre}
                  </p>
                  <InfoRow label="Provincia" value={selected.data.provincia} />
                  <InfoRow label="Usuarios"  value={selected.data.totalUsuarios} />
                  <InfoRow label="Admins"    value={selected.data.admins} />
                </>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* ── Modal crear/agregar grupo desde el mapa ── */}
      {modalGrupo && (
        <ModalGrupoMapa
          eventosIndividuales={selIndividuales}
          grupoExistente={puedeAgregarAGrupo ? selGruposSA[0] : null}
          superAdminId={user?.id}
          onConfirmar={() => {
            setModalGrupo(false)
            cancelarModoGrupo()
            onRefrescarEventos?.()
          }}
          onCerrar={() => setModalGrupo(false)}
        />
      )}
    </div>
  )
}

// ─── Modal crear grupo desde el mapa ─────────────────────────────────────────
const CATEGORIAS_LABEL = {
  HOMICIDIO:              { label: 'Homicidio / Sicariato',    emoji: '💀' },
  ATAQUE_ARMADO:          { label: 'Ataque armado',            emoji: '🔫' },
  PRODUCCION_NARCOTICOS:  { label: 'Producción de narcóticos', emoji: '🌿' },
  LOCALIDADES_CRIMINALES: { label: 'Localidades criminales',   emoji: '🏚️' },
  MARCADORES_CRIMINALES:  { label: 'Marcadores criminales',    emoji: '🗺️' },
  OPERATIVOS_FFOO:        { label: 'Operativos FFOO',          emoji: '🚔' },
  ROBO:                   { label: 'Robo',                     emoji: '🚨' },
  DROGAS:                 { label: 'Venta de estupefacientes', emoji: '⚠️' },
  SECUESTRO:              { label: 'Secuestro',                emoji: '🔒' },
  VIOLENCIA:              { label: 'Violencia / Agresiones',   emoji: '⚡' },
  PANDILLAS:              { label: 'Pandillas',                emoji: '👥' },
}

function ModalGrupoMapa({ eventosIndividuales, grupoExistente, superAdminId, onConfirmar, onCerrar }) {
  // grupoExistente != null → modo "añadir a grupo existente"
  // grupoExistente == null → modo "crear grupo nuevo"
  const modoAgregar = !!grupoExistente

  const avgLat = eventosIndividuales.reduce((s, e) => s + (e.latitud || 0), 0) / (eventosIndividuales.length || 1)
  const avgLng = eventosIndividuales.reduce((s, e) => s + (e.longitud || 0), 0) / (eventosIndividuales.length || 1)

  const [form, setForm] = useState({
    titulo:      '',
    categoria:   (grupoExistente || eventosIndividuales[0])?.categoria || 'HOMICIDIO',
    descripcion: '',
  })
  const [enviando, setEnviando] = useState(false)
  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }))

  const handleConfirmar = async () => {
    if (!modoAgregar && !form.descripcion.trim()) { alert('La descripción es requerida'); return }
    setEnviando(true)
    try {
      let resp
      if (modoAgregar) {
        // Añadir eventos individuales al grupo existente
        resp = await fetch(
          `${API_BASE}/api/eventos/grupo/${grupoExistente.id}/agregar?superAdminId=${superAdminId}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventoIds: eventosIndividuales.map(e => e.id) }),
          }
        )
      } else {
        // Crear grupo nuevo
        resp = await fetch(
          `${API_BASE}/api/eventos/crear-grupo?superAdminId=${superAdminId}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              titulo:      form.titulo,
              categoria:   form.categoria,
              descripcion: form.descripcion,
              latitud:     avgLat,
              longitud:    avgLng,
              eventoIds:   eventosIndividuales.map(e => e.id),
            }),
          }
        )
      }
      if (!resp.ok) throw new Error()
      onConfirmar()
    } catch {
      alert(modoAgregar ? 'Error al agregar al grupo' : 'Error al crear el grupo')
    } finally { setEnviando(false) }
  }

  const accentColor = modoAgregar ? '#f97316' : '#6366f1'
  const accentBg    = modoAgregar ? '#fff7ed' : '#eef2ff'
  const accentBorder= modoAgregar ? '#fed7aa' : '#c7d2fe'
  const accentText  = modoAgregar ? '#9a3412' : '#4338ca'

  return (
    <div style={{
      position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16,
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 400,
        padding: 20, boxShadow: '0 8px 30px rgba(0,0,0,0.25)', fontFamily: 'Inter, system-ui, sans-serif',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: 0 }}>
            {modoAgregar ? '➕ Añadir al grupo' : '🗂️ Crear Grupo'}
          </p>
          <button onClick={onCerrar} style={{ border: 'none', background: 'none', fontSize: 18, cursor: 'pointer', color: '#94a3b8' }}>✕</button>
        </div>

        {/* Grupo destino (modo agregar) */}
        {modoAgregar && (
          <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '8px 12px', marginBottom: 12 }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#9a3412', margin: '0 0 3px' }}>Grupo destino:</p>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', margin: 0 }}>
              {grupoExistente.titulo || '(sin título)'}
            </p>
          </div>
        )}

        {/* Eventos que se agregan */}
        <div style={{ background: accentBg, border: `1px solid ${accentBorder}`, borderRadius: 10, padding: '8px 12px', marginBottom: 14 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: accentText, margin: '0 0 5px' }}>
            {modoAgregar ? `Añadiendo ${eventosIndividuales.length} evento${eventosIndividuales.length !== 1 ? 's' : ''}:` : `Agrupando ${eventosIndividuales.length} eventos:`}
          </p>
          <div style={{ maxHeight: 72, overflowY: 'auto' }}>
            {eventosIndividuales.map(e => (
              <p key={e.id} style={{ fontSize: 11, color: accentColor, margin: '0 0 2px' }}>
                • {e.titulo || e.descripcionPublica?.slice(0, 55) || '(sin título)'}
              </p>
            ))}
          </div>
        </div>

        {/* Formulario solo para "crear grupo nuevo" */}
        {!modoAgregar && (
          <>
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>
                Categoría del marcador
              </label>
              <select value={form.categoria} onChange={e => set('categoria', e.target.value)}
                style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                {Object.entries(CATEGORIAS_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v.emoji} {v.label}</option>
                ))}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>
                Título <span style={{ color: '#94a3b8', fontWeight: 400 }}>(opcional)</span>
              </label>
              <input type="text" value={form.titulo} onChange={e => set('titulo', e.target.value)}
                placeholder="Ej: Zona de alta incidencia – Centro"
                style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', fontSize: 13, boxSizing: 'border-box' }} />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#64748b', display: 'block', marginBottom: 4 }}>
                Descripción *
              </label>
              <textarea value={form.descripcion} onChange={e => set('descripcion', e.target.value)}
                rows={3} placeholder="Resume la situación de los eventos agrupados..."
                style={{ width: '100%', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px', fontSize: 13, resize: 'none', boxSizing: 'border-box' }} />
            </div>
          </>
        )}

        {modoAgregar && <div style={{ marginBottom: 12 }} />}

        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handleConfirmar} disabled={enviando}
            style={{ flex: 1, padding: '10px 0', background: accentColor, color: '#fff', border: 'none',
                     borderRadius: 10, fontWeight: 700, fontSize: 14, cursor: enviando ? 'not-allowed' : 'pointer', opacity: enviando ? 0.6 : 1 }}>
            {enviando ? '...' : modoAgregar ? '➕ Añadir al grupo' : '🗂️ Crear grupo'}
          </button>
          <button onClick={onCerrar}
            style={{ padding: '10px 16px', background: '#f8fafc', border: '1px solid #e2e8f0',
                     borderRadius: 10, fontSize: 13, cursor: 'pointer', color: '#64748b' }}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Grupo de eventos: navegación ‹ 1/N › + tarjeta del evento actual ────────
function GrupoEventosCard({ eventos }) {
  const [idx, setIdx] = useState(0)
  const ev = eventos[idx]
  const multi = eventos.length > 1
  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', width: 320, overflow: 'hidden', borderRadius: 12 }}>
      {/* Barra de navegación */}
      {multi && (
        <div style={{
          display: 'flex', alignItems: 'center', background: '#F1F5F9',
          padding: '6px 10px', gap: 8,
        }}>
          <button
            onClick={() => setIdx(i => (i - 1 + eventos.length) % eventos.length)}
            style={{ width: 28, height: 28, borderRadius: '50%', border: 'none',
                     background: '#64748B', color: '#fff', fontSize: 16, cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            ‹
          </button>
          <span style={{ flex: 1, textAlign: 'center', fontSize: 12, fontWeight: 700, color: '#334155' }}>
            {idx + 1} / {eventos.length} eventos en este punto
          </span>
          <button
            onClick={() => setIdx(i => (i + 1) % eventos.length)}
            style={{ width: 28, height: 28, borderRadius: '50%', border: 'none',
                     background: '#64748B', color: '#fff', fontSize: 16, cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            ›
          </button>
        </div>
      )}
      <EventoCard evento={ev} />
    </div>
  )
}

// ─── Tarjeta de evento comunitario estilo OSINT 360 con carrusel ─────────────
function resolverFoto(path) {
  if (!path) return null
  return (path.startsWith('http://') || path.startsWith('https://')) ? path : `${API_BASE}${path}`
}

function FotoCarrusel({ fotos, maxH = 180 }) {
  const [idx, setIdx] = useState(0)
  if (!fotos.length) return null
  return (
    <div style={{ position: 'relative', width: '100%', background: '#000', borderRadius: 0, overflow: 'hidden' }}>
      <img
        src={fotos[idx]}
        alt={`foto ${idx + 1}`}
        style={{ width: '100%', height: maxH, objectFit: 'cover', display: 'block', cursor: 'pointer' }}
        onError={e => { e.target.style.display = 'none' }}
        onClick={() => window.open(fotos[idx], '_blank')}
      />
      {/* Flechas prev/next */}
      {fotos.length > 1 && (
        <>
          <button
            onClick={() => setIdx(i => (i - 1 + fotos.length) % fotos.length)}
            style={{
              position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)',
              background: 'rgba(0,0,0,0.5)', border: 'none', borderRadius: '50%',
              width: 28, height: 28, color: '#fff', fontSize: 14, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>‹</button>
          <button
            onClick={() => setIdx(i => (i + 1) % fotos.length)}
            style={{
              position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
              background: 'rgba(0,0,0,0.5)', border: 'none', borderRadius: '50%',
              width: 28, height: 28, color: '#fff', fontSize: 14, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>›</button>
          {/* Puntos indicadores */}
          <div style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)',
                        display: 'flex', gap: 5 }}>
            {fotos.map((_, i) => (
              <div key={i} onClick={() => setIdx(i)} style={{
                width: 8, height: 8, borderRadius: '50%', cursor: 'pointer',
                background: i === idx ? '#ffffff' : 'rgba(255,255,255,0.45)',
                transition: 'background 0.2s',
              }} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function EventoCard({ evento, fotoMaxH = 180 }) {
  const cat = getCatEvento(evento.categoria)
  const fotoCiudadano = resolverFoto(evento.fotoUrl)
  const fotosSa = evento.fotoSaUrl
    ? evento.fotoSaUrl.split('|||').map(u => u.trim()).filter(Boolean).map(resolverFoto).filter(Boolean)
    : []
  // Todas las fotos juntas en el carrusel: primero SA, luego ciudadano
  const todasFotos = [...fotosSa, ...(fotoCiudadano ? [fotoCiudadano] : [])].filter(Boolean)

  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden', borderRadius: 12 }}>

      {/* Carrusel de fotos arriba */}
      {todasFotos.length > 0 && <FotoCarrusel fotos={todasFotos} maxH={fotoMaxH} />}

      {/* Cuerpo */}
      <div style={{ padding: '12px 14px' }}>

        {/* Badge categoría */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8,
                      background: cat.color + '20', borderRadius: 20, padding: '3px 10px' }}>
          <img src={cat.icon} style={{ width: 18, height: 18, borderRadius: '50%' }} alt="" />
          <span style={{ fontSize: 11, fontWeight: 700, color: cat.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {cat.label}
          </span>
        </div>

        {/* Título */}
        <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>
          {evento.titulo}
        </p>

        {/* Descripción */}
        {evento.descripcionPublica && (
          <p style={{ margin: '0 0 8px', fontSize: 12, color: '#334155', lineHeight: 1.55 }}>
            {evento.descripcionPublica}
          </p>
        )}

        {/* Observaciones SA */}
        {evento.observacionesSa && (
          <div style={{ margin: '0 0 8px', padding: '7px 10px', background: '#f8fafc',
                        borderLeft: `3px solid ${cat.color}`, borderRadius: '0 6px 6px 0' }}>
            <p style={{ margin: 0, fontSize: 11, color: '#475569', lineHeight: 1.5,
                         wordBreak: 'break-word', overflowWrap: 'break-word' }}>
              <strong style={{ color: '#334155' }}>ℹ️ SA:</strong> {evento.observacionesSa}
            </p>
          </div>
        )}

        {/* Dirección */}
        {evento.direccion && evento.direccion !== 'Buscando ubicación…' && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4, marginBottom: 4 }}>
            <span style={{ fontSize: 12, flexShrink: 0 }}>📍</span>
            <p style={{ margin: 0, fontSize: 11, color: '#64748b', lineHeight: 1.4 }}>{evento.direccion}</p>
          </div>
        )}

        {/* Fecha */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6,
                      paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
          <span style={{ fontSize: 11 }}>📅</span>
          <p style={{ margin: 0, fontSize: 10, color: '#94a3b8' }}>
            {evento.fechaAprobacion || evento.fechaReporte}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Grupo SA: marcador único creado por el SA con sub-eventos ───────────────
function GrupoSACard({ grupoEvento, subEventos }) {
  const [idx, setIdx] = useState(0)
  const cat = getCatEvento(grupoEvento.categoria)

  if (!subEventos) {
    return (
      <div style={{ fontFamily: 'Inter, system-ui, sans-serif', width: 300, padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <img src={cat.icon} style={{ width: 22, height: 22 }} alt="" />
          <span style={{ fontSize: 11, fontWeight: 700, color: cat.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            ZONA AGRUPADA
          </span>
        </div>
        <p style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{grupoEvento.titulo}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: 12 }}>
          <div style={{ width: 14, height: 14, border: '2px solid #94a3b8', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          Cargando eventos del grupo...
        </div>
      </div>
    )
  }

  if (subEventos.length === 0) {
    return (
      <div style={{ fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden', borderRadius: 12 }}>
        <div style={{ padding: '10px 14px', background: cat.color + '18', borderBottom: `2px solid ${cat.color}30` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <img src={cat.icon} style={{ width: 18, height: 18 }} alt="" />
            <span style={{ fontSize: 11, fontWeight: 700, color: cat.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              ZONA AGRUPADA
            </span>
          </div>
        </div>
        <EventoCard evento={grupoEvento} />
      </div>
    )
  }

  const ev = subEventos[idx]
  const multi = subEventos.length > 1

  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', minWidth: 260, borderRadius: 10, overflow: 'hidden', background: '#fff', boxSizing: 'border-box' }}>
      {/* Header compacto — paddingRight 30px para que el ✕ de Google Maps no tape el texto */}
      <div style={{ padding: '9px 36px 9px 12px', background: cat.color, display: 'flex', alignItems: 'center', gap: 8 }}>
        <img src={cat.icon} style={{ width: 20, height: 20, flexShrink: 0 }} alt="" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
            Zona agrupada · {subEventos.length} eventos
          </div>
          {grupoEvento.titulo && (
            <div style={{ fontSize: 12, fontWeight: 700, color: '#fff', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {grupoEvento.titulo}
            </div>
          )}
        </div>
      </div>

      {/* Navegación */}
      {multi && (
        <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', padding: '5px 10px', gap: 6 }}>
          <button onClick={() => setIdx(i => (i - 1 + subEventos.length) % subEventos.length)}
            style={{ width: 24, height: 24, borderRadius: '50%', border: 'none', background: '#94a3b8',
                     color: '#fff', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1 }}>
            ‹
          </button>
          <span style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: 600, color: '#475569' }}>
            {idx + 1} de {subEventos.length}
          </span>
          <button onClick={() => setIdx(i => (i + 1) % subEventos.length)}
            style={{ width: 24, height: 24, borderRadius: '50%', border: 'none', background: '#94a3b8',
                     color: '#fff', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, lineHeight: 1 }}>
            ›
          </button>
        </div>
      )}

      {/* Contenido del sub-evento con scroll */}
      <div style={{ maxHeight: 280, overflowY: 'auto' }}>
        <EventoCard evento={ev} fotoMaxH={110} />
      </div>
    </div>
  )
}

function InfoRow({ label, value }) {
  return (
    <p style={{ fontSize: 12, marginBottom: 4, color: '#1e293b' }}>
      <span style={{ color: '#64748b' }}>{label}: </span>
      <strong>{value}</strong>
    </p>
  )
}
