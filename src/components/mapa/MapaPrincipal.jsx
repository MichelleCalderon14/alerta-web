import { useState, useCallback, useEffect, useRef } from 'react'
import { useLoadScript, GoogleMap, Marker, InfoWindow } from '@react-google-maps/api'
import { AlertTriangle, RefreshCw, MapPin, ExternalLink, Key, X } from 'lucide-react'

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
  alertas          = [],
  zonas            = [],
  alertasRealTime  = [],
  centerOverride   = null,
  alturaClase      = 'h-full',
  alertaSosEnFoco  = null,   // La alerta SOS seleccionada — único marcador RT visible
}) {
  const [selected,  setSelected]  = useState(null)
  const [mapRef,    setMapRef]    = useState(null)
  const [authError, setAuthError] = useState(false)
  const [direccion, setDireccion] = useState('')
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

  return (
    <div className={`${alturaClase} rounded-xl overflow-hidden border border-surface-200 shadow-card`}>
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

        {/* ── InfoWindow ── */}
        {selected && (selected.data.latitud || selected.data.longitud) && (
          <InfoWindow
            position={{ lat: Number(selected.data.latitud), lng: Number(selected.data.longitud) }}
            onCloseClick={() => setSelected(null)}
            options={{ pixelOffset: new window.google.maps.Size(0, -10) }}
          >
            <div style={{
              background: '#ffffff',
              color: '#1e293b',
              padding: '14px 16px',
              borderRadius: '12px',
              minWidth: '180px',
              fontFamily: 'Inter, system-ui, sans-serif',
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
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
              ) : (
                <>
                  <p style={{ fontWeight: 700, marginBottom: 8, color: '#004A99', fontSize: 13 }}>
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
