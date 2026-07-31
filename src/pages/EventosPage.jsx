import { useState, useEffect, useCallback, useRef } from 'react'
import { useLoadScript, GoogleMap, Marker, StandaloneSearchBox } from '@react-google-maps/api'
import { RefreshCw, MapPin, Plus, Search, Layers, Trash2, CheckSquare, Square, Edit3, X } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const CATEGORIAS = {
  HOMICIDIO:              { label: 'Homicidio / Sicariato',    emoji: '💀', icon: '/icons/ic_homicidio.png',               color: 'bg-red-100 text-red-800 border-red-200' },
  ATAQUE_ARMADO:          { label: 'Ataque armado',            emoji: '🔫', icon: '/icons/ic_ataque_armado.png',           color: 'bg-red-100 text-red-800 border-red-200' },
  PRODUCCION_NARCOTICOS:  { label: 'Producción de narcóticos', emoji: '🌿', icon: '/icons/ic_produccion_narcoticos.png',   color: 'bg-red-100 text-red-800 border-red-200' },
  LOCALIDADES_CRIMINALES: { label: 'Localidades criminales',   emoji: '🏚️', icon: '/icons/ic_localidades_criminales.png', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  MARCADORES_CRIMINALES:  { label: 'Marcadores criminales',    emoji: '🗺️', icon: '/icons/ic_marcadores_criminales.png',  color: 'bg-amber-100 text-amber-800 border-amber-200' },
  OPERATIVOS_FFOO:        { label: 'Operativos FFOO',          emoji: '🚔', icon: '/icons/ic_operativos_ffoo.png',         color: 'bg-blue-100 text-blue-800 border-blue-200' },
  ROBO:                   { label: 'Robo',                     emoji: '🚨', icon: '/icons/ic_robo.png',                   color: 'bg-orange-100 text-orange-800 border-orange-200' },
  DROGAS:                 { label: 'Venta de estupefacientes', emoji: '⚠️', icon: '/icons/ic_venta_de_estupefacientes.png', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  SECUESTRO:              { label: 'Secuestro',                emoji: '🔒', icon: '/icons/ic_secuestro.png',               color: 'bg-red-100 text-red-800 border-red-200' },
  VIOLENCIA:              { label: 'Violencia / Agresiones',   emoji: '⚡', icon: '/icons/ic_violencia.png',              color: 'bg-orange-100 text-orange-800 border-orange-200' },
  PANDILLAS:              { label: 'Pandillas',                emoji: '👥', icon: '/icons/ic_pandillas.png',              color: 'bg-amber-100 text-amber-800 border-amber-200' },
  ACCIDENTE:              { label: 'Accidente grave',          emoji: '🚧', icon: '/icons/ic_operativos_ffoo.png',         color: 'bg-gray-100 text-gray-800 border-gray-200' },
  OTRO:                   { label: 'Otro',                     emoji: '📍', icon: '/icons/ic_marcadores_criminales.png',   color: 'bg-gray-100 text-gray-800 border-gray-200' },
}

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
const BACKEND = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const CUENCA = { lat: -2.9001, lng: -79.0059 }
const MAP_SIMPLE = [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }]

const PROVINCIAS_EC = [
  'Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Esmeraldas',
  'Galápagos', 'Guayas', 'Imbabura', 'Loja', 'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo',
  'Orellana', 'Pastaza', 'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsáchilas',
  'Sucumbíos', 'Tungurahua', 'Zamora Chinchipe',
]

function normalizar(txt) {
  return txt.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

// Detecta la provincia dentro del texto de dirección geocodificada (ej: "..., Cuenca, Azuay, Ecuador")
function extraerProvincia(direccion) {
  if (!direccion) return null
  const norm = normalizar(direccion)
  return PROVINCIAS_EC.find(p => norm.includes(normalizar(p))) || null
}

function resolverUrl(path) {
  if (!path) return null
  return (path.startsWith('http://') || path.startsWith('https://')) ? path : `${BACKEND}${path}`
}

// Geocodifica texto usando el SDK de Maps (soporta Plus Codes, nombres de lugares, calles)
async function geocodificarTexto(texto) {
  if (!window.google?.maps?.Geocoder) return null
  const geocoder = new window.google.maps.Geocoder()
  const intentos = [texto, `${texto}, Ecuador`, `${texto}, Cuenca, Ecuador`]
  for (const intento of intentos) {
    const r = await new Promise(resolve => {
      geocoder.geocode({ address: intento, region: 'ec' }, (results, status) => {
        resolve(status === 'OK' && results?.length > 0 ? results[0] : null)
      })
    })
    if (r) return { lat: r.geometry.location.lat(), lng: r.geometry.location.lng(), direccion: r.formatted_address }
  }
  return null
}

export default function EventosPage() {
  const { user } = useAuth()
  const { isLoaded: mapsListo } = useLoadScript({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    libraries: ['places'],
    preventGoogleFontsLoading: true,
  })
  const [eventos, setEventos]               = useState([])
  const [loading, setLoading]               = useState(true)
  const [refreshing, setRefreshing]         = useState(false)
  const [modalRegistrar, setModalRegistrar] = useState(false)
  const [modalGrupo, setModalGrupo]         = useState(false)
  const [eventoEditando, setEventoEditando] = useState(null)
  const [seleccionados, setSeleccionados]   = useState(new Set())
  const [busqueda, setBusqueda]             = useState('')
  const [filtroCat, setFiltroCat]           = useState('')
  const [filtroTipo, setFiltroTipo]         = useState('todos')
  const [filtroProvincia, setFiltroProvincia] = useState('')

  // Provincia resuelta por coordenadas GPS (geocodificación inversa) para eventos sin dirección de texto
  const provinciaPorCoords = useRef({})   // id evento -> provincia | null
  const [, refrescarProvincias] = useState(0)

  useEffect(() => {
    if (!mapsListo || !window.google?.maps?.Geocoder) return
    const geocoder = new window.google.maps.Geocoder()
    eventos.forEach(ev => {
      if (provinciaPorCoords.current[ev.id] !== undefined) return // ya resuelto o en proceso
      if (extraerProvincia(ev.direccion)) return                  // ya se sabe por texto
      if (!ev.latitud || !ev.longitud) return
      provinciaPorCoords.current[ev.id] = null // marca en proceso, evita pedidos duplicados
      geocoder.geocode({ location: { lat: ev.latitud, lng: ev.longitud } }, (results, status) => {
        let provincia = null
        if (status === 'OK' && results?.length) {
          for (const r of results) {
            const comp = r.address_components.find(c => c.types.includes('administrative_area_level_1'))
            if (comp) { provincia = PROVINCIAS_EC.find(p => normalizar(p) === normalizar(comp.long_name)) || comp.long_name; break }
          }
        }
        provinciaPorCoords.current[ev.id] = provincia
        refrescarProvincias(n => n + 1)
      })
    })
  }, [eventos, mapsListo])

  const provinciaDe = (ev) => extraerProvincia(ev.direccion) || provinciaPorCoords.current[ev.id] || null

  const cargar = useCallback(async (loader = false) => {
    if (loader) setLoading(true)
    else setRefreshing(true)
    try {
      const { data } = await api.get('/eventos/aprobados-gestion', { params: { superAdminId: user.id } })
      setEventos(data)
    } catch {
      toast.error('Error al cargar eventos publicados')
    } finally { setLoading(false); setRefreshing(false) }
  }, [user?.id])

  useEffect(() => { cargar(true) }, [cargar])
  useEffect(() => {
    const id = setInterval(() => cargar(false), 30_000)
    return () => clearInterval(id)
  }, [cargar])

  const handlePublicarDirecto = async (form) => {
    try {
      await api.post('/eventos/publicar-directo', form, { params: { superAdminId: user.id } })
      toast.success('✅ Evento publicado en el mapa')
      setModalRegistrar(false)
      cargar(false)
    } catch { toast.error('Error al publicar el evento') }
  }

  const handleCrearGrupo = async (form) => {
    try {
      await api.post('/eventos/crear-grupo', form, { params: { superAdminId: user.id } })
      toast.success('✅ Grupo creado correctamente')
      setModalGrupo(false)
      setSeleccionados(new Set())
      cargar(false)
    } catch { toast.error('Error al crear el grupo') }
  }

  const handleEditarEvento = async (payload) => {
    try {
      await api.put(`/eventos/${eventoEditando.id}/editar`, payload, { params: { superAdminId: user.id } })
      toast.success('✅ Evento actualizado')
      setEventoEditando(null)
      cargar(false)
    } catch { toast.error('Error al actualizar el evento') }
  }

  const handleDisolverGrupo = async (id) => {
    if (!window.confirm('¿Disolver este grupo? Los eventos vuelven a mostrarse individualmente en el mapa.')) return
    try {
      await api.delete(`/eventos/grupo/${id}`, { params: { superAdminId: user.id } })
      toast.success('Grupo disuelto')
      cargar(false)
    } catch { toast.error('Error al disolver el grupo') }
  }

  const handleEliminarEvento = async (id) => {
    if (!window.confirm('¿Eliminar este evento del mapa? Esta acción no se puede deshacer.')) return
    try {
      await api.delete(`/eventos/${id}`, { params: { superAdminId: user.id } })
      toast.success('Evento eliminado del mapa')
      cargar(false)
    } catch { toast.error('Error al eliminar el evento') }
  }

  const toggleSeleccion = (id) => {
    setSeleccionados(prev => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const eventosIndividuales = eventos.filter(e => !e.esGrupo && !e.grupoId)
  const seleccionadosList   = eventosIndividuales.filter(e => seleccionados.has(e.id))

  const provinciasDisponibles = [...new Set(
    eventos.map(ev => provinciaDe(ev)).filter(Boolean)
  )].sort()

  const eventosFiltrados = eventos.filter(ev => {
    const texto = busqueda.toLowerCase()
    const coincideTexto = !texto ||
      ev.titulo?.toLowerCase().includes(texto) ||
      ev.descripcionPublica?.toLowerCase().includes(texto) ||
      ev.direccion?.toLowerCase().includes(texto) ||
      (CATEGORIAS[ev.categoria]?.label || '').toLowerCase().includes(texto)
    const coincideCat  = !filtroCat  || ev.categoria === filtroCat
    const coincideTipo = filtroTipo === 'todos'
      || (filtroTipo === 'grupo'       && ev.esGrupo)
      || (filtroTipo === 'individual'  && !ev.esGrupo && !ev.grupoId)
      || (filtroTipo === 'sub'         && !!ev.grupoId)
    const coincideProvincia = !filtroProvincia || provinciaDe(ev) === filtroProvincia
    return coincideTexto && coincideCat && coincideTipo && coincideProvincia
  })

  return (
    <div className="max-w-4xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-ink-primary">🗺️ Eventos Comunitarios</h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Gestiona los eventos publicados en el mapa de la comunidad
          </p>
        </div>
        <div className="ml-auto flex gap-2 flex-wrap">
          {seleccionados.size >= 2 && (
            <button onClick={() => setModalGrupo(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors">
              <Layers size={14} /> Agrupar seleccionados ({seleccionados.size})
            </button>
          )}
          <button onClick={() => setModalRegistrar(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 text-white text-xs font-medium rounded-lg hover:bg-brand-700 transition-colors">
            <Plus size={14} /> Registrar evento
          </button>
          <button onClick={() => cargar(false)} disabled={refreshing} className="btn-secondary">
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Instrucción de agrupación */}
      {eventosIndividuales.length >= 2 && seleccionados.size < 2 && (
        <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-3 text-xs text-brand-700">
          💡 Selecciona 2 o más eventos individuales para agruparlos en un solo marcador del mapa.
        </div>
      )}

      {/* Filtros */}
      {!loading && eventos.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-40">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input type="text" placeholder="Buscar..." value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-sm border border-surface-200 rounded-lg focus:outline-none focus:border-brand-500" />
          </div>
          <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
            className="border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500">
            <option value="todos">Todos los tipos</option>
            <option value="individual">Solo individuales</option>
            <option value="grupo">Solo grupos</option>
            <option value="sub">Dentro de grupos</option>
          </select>
          <select value={filtroCat} onChange={e => setFiltroCat(e.target.value)}
            className="border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500">
            <option value="">Todas las categorías</option>
            {Object.entries(CATEGORIAS).filter(([k]) => !['ACCIDENTE','OTRO'].includes(k)).map(([k, v]) => (
              <option key={k} value={k}>{v.emoji} {v.label}</option>
            ))}
          </select>
          <select value={filtroProvincia} onChange={e => setFiltroProvincia(e.target.value)}
            className="border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-500">
            <option value="">Todas las ciudades/provincias</option>
            {provinciasDisponibles.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          {(busqueda || filtroCat || filtroTipo !== 'todos' || filtroProvincia) && (
            <button onClick={() => { setBusqueda(''); setFiltroCat(''); setFiltroTipo('todos'); setFiltroProvincia('') }}
              className="px-3 py-2 text-xs text-ink-secondary border border-surface-200 rounded-lg hover:bg-surface-50">
              ✕ Limpiar
            </button>
          )}
        </div>
      )}

      {loading ? <PageLoader /> : eventos.length === 0 ? (
        <div className="text-center py-16 text-ink-secondary">
          <Edit3 size={40} className="mx-auto mb-3 text-ink-muted" />
          <p className="font-medium">Sin eventos publicados</p>
          <p className="text-sm mt-1">Registra el primer evento o aprueba reportes ciudadanos desde la app</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-ink-secondary">
            {eventosFiltrados.length} de {eventos.length} evento{eventos.length !== 1 ? 's' : ''}
            {seleccionados.size > 0 && (
              <span className="ml-2 text-blue-700 font-medium">
                · {seleccionados.size} seleccionado{seleccionados.size !== 1 ? 's' : ''}
                <button onClick={() => setSeleccionados(new Set())} className="ml-2 text-xs text-ink-muted hover:text-red-500">
                  (limpiar)
                </button>
              </span>
            )}
          </p>
          {eventosFiltrados.length === 0 ? (
            <div className="text-center py-10 text-ink-secondary">
              <p className="font-medium">Sin resultados</p>
              <p className="text-sm mt-1">Prueba con otros términos o filtros</p>
            </div>
          ) : eventosFiltrados.map(ev => (
            <EventoPublicadoCard
              key={ev.id}
              evento={ev}
              seleccionado={seleccionados.has(ev.id)}
              onToggleSeleccion={() => !ev.esGrupo && !ev.grupoId && toggleSeleccion(ev.id)}
              onDisolverGrupo={() => handleDisolverGrupo(ev.id)}
              onEditar={() => setEventoEditando(ev)}
              onEliminar={() => handleEliminarEvento(ev.id)}
            />
          ))}
        </div>
      )}

      {modalRegistrar && (
        <ModalRegistrarSA
          onConfirmar={handlePublicarDirecto}
          onCerrar={() => setModalRegistrar(false)}
        />
      )}

      {modalGrupo && (
        <ModalCrearGrupo
          eventosSeleccionados={seleccionadosList}
          onConfirmar={handleCrearGrupo}
          onCerrar={() => setModalGrupo(false)}
        />
      )}

      {eventoEditando && (
        <ModalEditarEvento
          evento={eventoEditando}
          onConfirmar={handleEditarEvento}
          onCerrar={() => setEventoEditando(null)}
        />
      )}
    </div>
  )
}

// ── Tarjeta de evento publicado ──────────────────────────────────────────────

function EventoPublicadoCard({ evento, seleccionado, onToggleSeleccion, onDisolverGrupo, onEditar, onEliminar }) {
  const cat            = CATEGORIAS[evento.categoria] || CATEGORIAS.OTRO
  const esGrupo        = evento.esGrupo === true
  const esSubGrupo     = !!evento.grupoId
  const seleccionable  = !esGrupo && !esSubGrupo

  return (
    <div className={`bg-white border rounded-xl p-4 shadow-sm transition-all
      ${seleccionado  ? 'border-blue-400 ring-1 ring-blue-200' :
        esGrupo       ? 'border-blue-200 bg-blue-50/30' :
        esSubGrupo    ? 'border-dashed border-surface-300 bg-surface-50/50 ml-6' :
                        'border-surface-200'}
    `}>
      <div className="flex items-start gap-3">

        {/* Indicador izquierdo */}
        {seleccionable && (
          <button onClick={onToggleSeleccion} className="mt-0.5 shrink-0">
            {seleccionado
              ? <CheckSquare size={18} className="text-blue-600" />
              : <Square size={18} className="text-ink-muted hover:text-blue-400" />}
          </button>
        )}
        {esGrupo    && <Layers size={18} className="mt-0.5 shrink-0 text-blue-500" />}
        {esSubGrupo && <span className="mt-1 text-xs text-ink-muted shrink-0">↳</span>}

        {/* Contenido */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${cat.color}`}>
                {cat.emoji} {cat.label}
              </span>
              {esGrupo && (
                <span className="text-xs bg-blue-100 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-semibold">
                  GRUPO
                </span>
              )}
              {esSubGrupo && (
                <span className="text-xs bg-surface-100 text-ink-muted border border-surface-200 px-2 py-0.5 rounded-full">
                  en grupo
                </span>
              )}
            </div>
            <span className="text-xs text-ink-muted">{evento.fechaAprobacion || evento.fechaReporte}</span>
          </div>

          {evento.titulo && (
            <p className="mt-1 text-sm font-semibold text-ink-primary">{evento.titulo}</p>
          )}
          {evento.descripcionPublica && (
            <p className="text-xs text-ink-secondary line-clamp-2 mt-0.5">{evento.descripcionPublica}</p>
          )}
          {evento.direccion && (
            <p className="flex items-center gap-1 text-xs text-ink-muted mt-1">
              <MapPin size={11} /> {evento.direccion}
            </p>
          )}
        </div>

        {/* Acciones */}
        <div className="shrink-0 flex items-center gap-1.5">
          {!esGrupo && (
            <button onClick={onEditar}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors">
              <Edit3 size={12} /> Editar
            </button>
          )}
          {esGrupo && (
            <button onClick={onDisolverGrupo}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors">
              <Trash2 size={12} /> Disolver
            </button>
          )}
          {!esGrupo && (
            <button onClick={onEliminar}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors">
              <X size={12} /> Eliminar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Modal registrar evento (Feature 2: con mapa) ─────────────────────────────

function ModalRegistrarSA({ onConfirmar, onCerrar }) {
  const [form, setForm] = useState({
    categoria:       'HOMICIDIO',
    titulo:          '',
    descripcion:     '',
    observacionesSa: '',
    direccion:       '',
    latitud:         '',
    longitud:        '',
    fotoSaUrl1:      '',
    fotoSaUrl2:      '',
    fotoSaUrl3:      '',
  })
  const [busqueda, setBusqueda]         = useState('')
  const [buscando, setBuscando]         = useState(false)
  const [enviando, setEnviando]         = useState(false)
  const [showMapPicker, setShowMapPicker] = useState(false)

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }))

  const buscarDireccion = async () => {
    const q = busqueda.trim()
    if (!q) return
    if (!window.google?.maps) { alert('El mapa aún no está listo, espera un momento.'); return }
    setBuscando(true)
    let r = await geocodificarTexto(q)
    if (!r && window.google?.maps?.places?.PlacesService) {
      r = await new Promise(resolve => {
        const div = document.createElement('div')
        const svc = new window.google.maps.places.PlacesService(div)
        svc.textSearch({ query: `${q} Ecuador`, region: 'ec' }, (results, status) => {
          if (status === window.google.maps.places.PlacesServiceStatus.OK && results?.length > 0) {
            const loc = results[0].geometry.location
            resolve({ lat: loc.lat(), lng: loc.lng(), direccion: results[0].formatted_address || results[0].name })
          } else resolve(null)
        })
      })
    }
    if (r) {
      setForm(prev => ({ ...prev, latitud: r.lat.toFixed(6), longitud: r.lng.toFixed(6), direccion: r.direccion }))
    } else {
      alert('No se encontró la ubicación.\nConsejos:\n• Calles: "Gran Colombia y Sucre, Cuenca"\n• Lugares: "Cascadas de Racar"\n• Plus Code: "5X43+G3G Putuchi"')
    }
    setBuscando(false)
  }

  const handleEnviar = async () => {
    if (!form.descripcion.trim()) return alert('La descripción es requerida')
    if (!form.latitud || !form.longitud) return alert('Selecciona la ubicación del evento')
    setEnviando(true)
    const fotoSaUrls = [form.fotoSaUrl1, form.fotoSaUrl2, form.fotoSaUrl3].filter(u => u.trim())
    try {
      await onConfirmar({
        categoria:       form.categoria,
        titulo:          form.titulo,
        descripcion:     form.descripcion,
        observacionesSa: form.observacionesSa,
        direccion:       form.direccion,
        latitud:         parseFloat(form.latitud),
        longitud:        parseFloat(form.longitud),
        fotoSaUrls,
      })
    } finally { setEnviando(false) }
  }

  const urlValida = (url) => {
    if (!url) return false
    try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:' }
    catch { return false }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink-primary">📝 Registrar Evento Verificado</h2>
            <button onClick={onCerrar} className="text-ink-muted hover:text-ink-primary text-lg leading-none">✕</button>
          </div>

          <p className="text-xs text-brand-700 bg-brand-50 border border-brand-200 rounded-lg px-3 py-2">
            Este evento se publicará <strong>directamente</strong> en el mapa sin pasar por revisión.
          </p>

          <div className="space-y-3">
            {/* Categoría */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Categoría</label>
              <select value={form.categoria} onChange={e => set('categoria', e.target.value)}
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm">
                {Object.entries(CATEGORIAS).filter(([k]) => !['ACCIDENTE','OTRO'].includes(k)).map(([k, v]) => (
                  <option key={k} value={k}>{v.emoji} {v.label}</option>
                ))}
              </select>
            </div>

            {/* Título */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">
                Título <span className="text-ink-muted">(dejar vacío para auto-generar)</span>
              </label>
              <input type="text" value={form.titulo} onChange={e => set('titulo', e.target.value)}
                placeholder="Ej: Robos frecuentes en Av. Solano"
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm" />
            </div>

            {/* Descripción */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Descripción *</label>
              <textarea value={form.descripcion} onChange={e => set('descripcion', e.target.value)}
                rows={3} placeholder="Describe el evento verificado..."
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm resize-none" />
            </div>

            {/* Observaciones */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Observaciones adicionales</label>
              <textarea value={form.observacionesSa} onChange={e => set('observacionesSa', e.target.value)}
                rows={2} placeholder="Información de contexto para los usuarios..."
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm resize-none" />
            </div>

            {/* Ubicación — texto + mapa */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Ubicación del evento *</label>
              <div className="mt-1 flex gap-2">
                <input type="text" value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && buscarDireccion()}
                  placeholder="Ej: Calle Gran Colombia, Cuenca, Ecuador"
                  className="flex-1 border border-surface-200 rounded-lg px-3 py-2 text-sm" />
                <button onClick={buscarDireccion} disabled={buscando}
                  className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  <Search size={12} />{buscando ? '...' : 'Buscar'}
                </button>
              </div>

              <button onClick={() => setShowMapPicker(true)}
                className="mt-2 w-full flex items-center justify-center gap-2 py-2 border-2 border-dashed border-blue-300 rounded-lg text-xs text-blue-600 hover:bg-blue-50 transition-colors">
                <MapPin size={14} /> Seleccionar en el mapa
              </button>

              {form.direccion && (
                <p className="mt-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                  📍 {form.direccion}
                  {form.latitud && <span className="text-ink-muted ml-1">({form.latitud}, {form.longitud})</span>}
                </p>
              )}
              {!form.direccion && (
                <p className="mt-1 text-xs text-ink-muted">
                  Escribe la dirección y presiona Buscar, o selecciona directamente en el mapa
                </p>
              )}
            </div>

            {/* Fotos SA */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-ink-secondary">
                Imágenes <span className="text-ink-muted">(hasta 3, opcional)</span>
              </label>
              {[1, 2, 3].map(n => {
                const key = `fotoSaUrl${n}`
                const val = form[key]
                return (
                  <div key={n}>
                    <div className="flex gap-2 items-center">
                      <span className="text-xs text-ink-muted w-4">{n}.</span>
                      <input type="url" value={val} onChange={e => set(key, e.target.value)}
                        placeholder="https://ejemplo.com/imagen.jpg"
                        className="flex-1 border border-surface-200 rounded-lg px-3 py-1.5 text-sm" />
                    </div>
                    {urlValida(val) && (
                      <div className="mt-1 ml-6">
                        <ImagenSegura src={val} alt={`Imagen ${n}`}
                          className="w-full max-h-40 object-cover rounded-lg border border-surface-200" mostrarError />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleEnviar} disabled={enviando}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 disabled:opacity-50 transition-colors">
              {enviando ? 'Publicando...' : '🗺️ Publicar en el mapa'}
            </button>
            <button onClick={onCerrar}
              className="px-4 py-2.5 border border-surface-200 text-ink-secondary text-sm rounded-xl hover:bg-surface-50">
              Cancelar
            </button>
          </div>
        </div>
      </div>

      {showMapPicker && (
        <MapPickerModal
          initialCenter={
            form.latitud && form.longitud
              ? { lat: parseFloat(form.latitud), lng: parseFloat(form.longitud) }
              : CUENCA
          }
          onSeleccionar={({ lat, lng, direccion }) => {
            set('latitud',  lat.toFixed(6))
            set('longitud', lng.toFixed(6))
            if (direccion) set('direccion', direccion)
          }}
          onCerrar={() => setShowMapPicker(false)}
        />
      )}
    </div>
  )
}

// ── Modal editar evento ───────────────────────────────────────────────────────

function ModalEditarEvento({ evento, onConfirmar, onCerrar }) {
  const fotosSaIniciales = (evento.fotoSaUrl || '').split('|||').filter(Boolean)
  const [form, setForm] = useState({
    categoria:       evento.categoria || 'HOMICIDIO',
    titulo:          evento.titulo || '',
    descripcion:     evento.descripcionPublica || '',
    observacionesSa: evento.observacionesSa || '',
    direccion:       evento.direccion || '',
    latitud:         evento.latitud?.toString() || '',
    longitud:        evento.longitud?.toString() || '',
    fotos:           fotosSaIniciales.length > 0 ? fotosSaIniciales : ['', '', ''],
  })
  const [busquedaDir, setBusquedaDir]     = useState('')
  const [buscandoDir, setBuscandoDir]     = useState(false)
  const [showMapPicker, setShowMapPicker] = useState(false)
  const [enviando, setEnviando]           = useState(false)

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }))

  const buscarDireccion = async () => {
    const q = busquedaDir.trim()
    if (!q) return
    if (!window.google?.maps) { alert('Carga el picker de mapa primero para activar la búsqueda.'); return }
    setBuscandoDir(true)
    let r = await geocodificarTexto(q)
    if (!r && window.google?.maps?.places?.PlacesService) {
      r = await new Promise(resolve => {
        const div = document.createElement('div')
        const svc = new window.google.maps.places.PlacesService(div)
        svc.textSearch({ query: `${q} Ecuador`, region: 'ec' }, (results, status) => {
          if (status === window.google.maps.places.PlacesServiceStatus.OK && results?.length > 0) {
            const loc = results[0].geometry.location
            resolve({ lat: loc.lat(), lng: loc.lng(), direccion: results[0].formatted_address || results[0].name })
          } else resolve(null)
        })
      })
    }
    if (r) {
      setForm(prev => ({ ...prev, latitud: r.lat.toFixed(6), longitud: r.lng.toFixed(6), direccion: r.direccion }))
    } else {
      alert('No se encontró la ubicación.\nConsejos:\n• Calles: "Gran Colombia y Sucre, Cuenca"\n• Lugares: "Cascadas de Racar"\n• Plus Code: "5X43+G3G Putuchi"')
    }
    setBuscandoDir(false)
  }

  const handleEnviar = async () => {
    if (!form.descripcion.trim()) return alert('La descripción es requerida')
    setEnviando(true)
    try {
      await onConfirmar({
        categoria:        form.categoria,
        titulo:           form.titulo,
        descripcionPublica: form.descripcion,
        observacionesSa:  form.observacionesSa,
        latitud:          form.latitud ? parseFloat(form.latitud) : undefined,
        longitud:         form.longitud ? parseFloat(form.longitud) : undefined,
        fotoSaUrls:       form.fotos.filter(u => u.trim()),
      })
    } finally { setEnviando(false) }
  }

  const fotosCount = form.fotos.filter(u => u.trim()).length

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink-primary">✏️ Editar Evento</h2>
            <button onClick={onCerrar} className="text-ink-muted hover:text-ink-primary text-lg leading-none">✕</button>
          </div>

          {/* Foto original del ciudadano — verificación */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
            <p className="text-xs font-semibold text-amber-800 mb-2">
              📷 Foto original del reporte — verifica que sea real antes de guardar
            </p>
            {evento.fotoUrl ? (
              <a href={resolverUrl(evento.fotoUrl)} target="_blank" rel="noopener noreferrer">
                <ImagenSegura src={resolverUrl(evento.fotoUrl)} alt="Foto original del reporte"
                  className="w-full max-h-56 object-cover rounded-lg border border-surface-200" mostrarError />
              </a>
            ) : (
              <p className="text-xs text-ink-muted">Este reporte no incluye ninguna foto del ciudadano.</p>
            )}
          </div>

          {/* Categoría */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Categoría</label>
            <select value={form.categoria} onChange={e => set('categoria', e.target.value)}
              className="w-full border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400">
              {Object.entries(CATEGORIAS).filter(([k]) => !['ACCIDENTE','OTRO'].includes(k)).map(([k, v]) => (
                <option key={k} value={k}>{v.emoji} {v.label}</option>
              ))}
            </select>
          </div>

          {/* Título */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Título</label>
            <input type="text" value={form.titulo} onChange={e => set('titulo', e.target.value)}
              placeholder="Ej: Robo a mano armada"
              className="w-full border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Descripción pública <span className="text-red-500">*</span></label>
            <textarea rows={3} value={form.descripcion} onChange={e => set('descripcion', e.target.value)}
              placeholder="Descripción visible para todos los usuarios"
              className="w-full border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400 resize-none" />
          </div>

          {/* Observaciones SA */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Observaciones internas SA</label>
            <textarea rows={2} value={form.observacionesSa} onChange={e => set('observacionesSa', e.target.value)}
              placeholder="Notas internas del Super Administrador"
              className="w-full border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400 resize-none" />
          </div>

          {/* Ubicación */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Ubicación</label>
            <div className="flex gap-2 mb-2">
              <input type="text" value={busquedaDir} onChange={e => setBusquedaDir(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && buscarDireccion()}
                placeholder="Buscar dirección... (ej: Gran Colombia y Sucre, Cuenca)"
                className="flex-1 border border-surface-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
              <button onClick={buscarDireccion} disabled={buscandoDir}
                className="px-3 py-2 bg-blue-600 text-white text-xs rounded-lg hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap">
                {buscandoDir ? '...' : '🔍 Buscar'}
              </button>
            </div>
            {form.latitud && form.longitud ? (
              <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <MapPin size={14} className="text-green-600 shrink-0" />
                <span className="text-xs text-green-800 flex-1 truncate">{form.direccion || `${form.latitud}, ${form.longitud}`}</span>
                <button onClick={() => setShowMapPicker(true)}
                  className="text-xs text-blue-600 underline hover:text-blue-800 whitespace-nowrap">
                  Ajustar en mapa
                </button>
              </div>
            ) : (
              <button onClick={() => setShowMapPicker(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-surface-300 rounded-lg text-xs text-ink-secondary hover:border-blue-400 hover:text-blue-600 transition-colors">
                <MapPin size={14} /> Seleccionar en el mapa
              </button>
            )}
          </div>

          {/* Fotos SA */}
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
              Fotos verificadas SA
              <span className="ml-2 font-normal text-ink-muted">({fotosCount} foto{fotosCount !== 1 ? 's' : ''})</span>
            </label>
            {form.fotos.map((url, i) => (
              <div key={i} className="flex gap-2 mb-1.5">
                <input type="url" value={url} onChange={e => {
                    const fs = [...form.fotos]; fs[i] = e.target.value; set('fotos', fs)
                  }}
                  placeholder={`URL imagen ${i + 1}`}
                  className="flex-1 border border-surface-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-blue-400" />
                {form.fotos.length > 1 && (
                  <button onClick={() => set('fotos', form.fotos.filter((_, j) => j !== i))}
                    className="text-red-400 hover:text-red-600 px-1.5">✕</button>
                )}
              </div>
            ))}
            {form.fotos.length < 5 && (
              <button onClick={() => set('fotos', [...form.fotos, ''])}
                className="text-xs text-blue-600 hover:text-blue-800 mt-1">+ Añadir foto</button>
            )}
          </div>

          {/* Botones */}
          <div className="flex gap-3 pt-2">
            <button onClick={onCerrar}
              className="flex-1 py-2.5 border border-surface-200 rounded-xl text-sm text-ink-secondary hover:bg-surface-50 transition-colors">
              Cancelar
            </button>
            <button onClick={handleEnviar} disabled={enviando}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition-colors">
              {enviando ? 'Guardando...' : '💾 Guardar cambios'}
            </button>
          </div>
        </div>
      </div>

      {showMapPicker && (
        <MapPickerModal
          initialCenter={form.latitud && form.longitud
            ? { lat: parseFloat(form.latitud), lng: parseFloat(form.longitud) }
            : null}
          onSeleccionar={({ lat, lng, direccion }) => {
            setForm(prev => ({
              ...prev,
              latitud: lat.toFixed(6),
              longitud: lng.toFixed(6),
              direccion: direccion || prev.direccion,
            }))
          }}
          onCerrar={() => setShowMapPicker(false)}
        />
      )}
    </div>
  )
}

// ── Modal crear grupo ─────────────────────────────────────────────────────────

function ModalCrearGrupo({ eventosSeleccionados, onConfirmar, onCerrar }) {
  const avgLat = eventosSeleccionados.reduce((s, e) => s + (e.latitud || 0), 0) / eventosSeleccionados.length
  const avgLng = eventosSeleccionados.reduce((s, e) => s + (e.longitud || 0), 0) / eventosSeleccionados.length

  const [form, setForm] = useState({
    titulo:      '',
    categoria:   eventosSeleccionados[0]?.categoria || 'HOMICIDIO',
    descripcion: '',
    latitud:     isNaN(avgLat) ? '' : avgLat.toFixed(6),
    longitud:    isNaN(avgLng) ? '' : avgLng.toFixed(6),
    direccion:   '',
  })
  const [showMapPicker, setShowMapPicker] = useState(false)
  const [enviando, setEnviando]           = useState(false)

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }))

  const handleConfirmar = async () => {
    if (!form.descripcion.trim()) return alert('La descripción del grupo es requerida')
    if (!form.latitud || !form.longitud) return alert('Selecciona la ubicación del marcador del grupo')
    setEnviando(true)
    try {
      await onConfirmar({
        titulo:      form.titulo,
        categoria:   form.categoria,
        descripcion: form.descripcion,
        latitud:     parseFloat(form.latitud),
        longitud:    parseFloat(form.longitud),
        direccion:   form.direccion,
        eventoIds:   eventosSeleccionados.map(e => e.id),
      })
    } finally { setEnviando(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink-primary">🗂️ Crear Grupo de Eventos</h2>
            <button onClick={onCerrar} className="text-ink-muted hover:text-ink-primary text-lg leading-none">✕</button>
          </div>

          {/* Lista de eventos a agrupar */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <p className="text-xs font-semibold text-blue-700 mb-2">
              Eventos a agrupar ({eventosSeleccionados.length})
            </p>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {eventosSeleccionados.map(e => {
                const cat = CATEGORIAS[e.categoria] || CATEGORIAS.OTRO
                return (
                  <p key={e.id} className="text-xs text-blue-600">
                    {cat.emoji} {e.titulo || e.descripcionPublica?.slice(0, 60) || '(sin título)'}
                  </p>
                )
              })}
            </div>
          </div>

          <div className="space-y-3">
            {/* Categoría */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Categoría del marcador de grupo</label>
              <select value={form.categoria} onChange={e => set('categoria', e.target.value)}
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm">
                {Object.entries(CATEGORIAS).filter(([k]) => !['ACCIDENTE','OTRO'].includes(k)).map(([k, v]) => (
                  <option key={k} value={k}>{v.emoji} {v.label}</option>
                ))}
              </select>
            </div>

            {/* Título */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">
                Título del grupo <span className="text-ink-muted">(dejar vacío para auto-generar)</span>
              </label>
              <input type="text" value={form.titulo} onChange={e => set('titulo', e.target.value)}
                placeholder="Ej: Zona de alta incidencia – Sector Norte"
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm" />
            </div>

            {/* Descripción */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">Descripción del grupo *</label>
              <textarea value={form.descripcion} onChange={e => set('descripcion', e.target.value)}
                rows={3} placeholder="Resume la situación de los eventos agrupados..."
                className="mt-1 w-full border border-surface-200 rounded-lg px-3 py-2 text-sm resize-none" />
            </div>

            {/* Ubicación del marcador */}
            <div>
              <label className="text-xs font-medium text-ink-secondary">
                Ubicación del marcador en el mapa
              </label>
              <div className="mt-1 flex gap-2 items-center">
                <p className="flex-1 text-xs bg-surface-50 border border-surface-200 rounded-lg px-3 py-2 text-ink-secondary">
                  {form.direccion
                    ? `📍 ${form.direccion}`
                    : form.latitud
                      ? `📍 ${form.latitud}, ${form.longitud} (promedio eventos)`
                      : 'Sin ubicación definida'}
                </p>
                <button onClick={() => setShowMapPicker(true)}
                  className="shrink-0 px-3 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700">
                  <MapPin size={12} className="inline mr-1" />Ajustar
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleConfirmar} disabled={enviando}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors">
              <Layers size={16} /> {enviando ? 'Creando...' : 'Crear grupo'}
            </button>
            <button onClick={onCerrar}
              className="px-4 py-2.5 border border-surface-200 text-ink-secondary text-sm rounded-xl hover:bg-surface-50">
              Cancelar
            </button>
          </div>
        </div>
      </div>

      {showMapPicker && (
        <MapPickerModal
          initialCenter={
            form.latitud && form.longitud
              ? { lat: parseFloat(form.latitud), lng: parseFloat(form.longitud) }
              : CUENCA
          }
          onSeleccionar={({ lat, lng, direccion }) => {
            set('latitud',  lat.toFixed(6))
            set('longitud', lng.toFixed(6))
            if (direccion) set('direccion', direccion)
          }}
          onCerrar={() => setShowMapPicker(false)}
        />
      )}
    </div>
  )
}

// ── Modal selector de mapa (Feature 2) ───────────────────────────────────────

function MapPickerModal({ initialCenter, onSeleccionar, onCerrar }) {
  const { isLoaded } = useLoadScript({
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    libraries: ['places'],
    preventGoogleFontsLoading: true,
  })
  const [marker, setMarker]       = useState(initialCenter || null)
  const [direccion, setDireccion] = useState('')
  const [searchBox, setSearchBox] = useState(null)
  const [mapRef, setMapRef]       = useState(null)

  const geocodificar = (lat, lng) => {
    if (!window.google?.maps?.Geocoder) return
    new window.google.maps.Geocoder().geocode(
      { location: { lat, lng } },
      (results, status) => {
        if (status === 'OK' && results[0]) setDireccion(results[0].formatted_address)
        else setDireccion('')
      }
    )
  }

  useEffect(() => {
    if (isLoaded && initialCenter) geocodificar(initialCenter.lat, initialCenter.lng)
  }, [isLoaded]) // eslint-disable-line

  const onPlacesChanged = () => {
    if (!searchBox) return
    const places = searchBox.getPlaces()
    if (!places || places.length === 0) return
    const place = places[0]
    if (!place.geometry?.location) return
    const lat = place.geometry.location.lat()
    const lng = place.geometry.location.lng()
    const pos = { lat, lng }
    setMarker(pos)
    setDireccion(place.formatted_address || place.name || '')
    if (mapRef) {
      if (place.geometry.viewport) mapRef.fitBounds(place.geometry.viewport)
      else mapRef.panTo(pos)
    }
  }

  const handleMapClick = (e) => {
    const lat = e.latLng.lat(); const lng = e.latLng.lng()
    setMarker({ lat, lng }); geocodificar(lat, lng)
  }

  const handleDragEnd = (e) => {
    const lat = e.latLng.lat(); const lng = e.latLng.lng()
    setMarker({ lat, lng }); geocodificar(lat, lng)
  }

  const handleConfirmar = () => {
    if (!marker) return
    onSeleccionar({ lat: marker.lat, lng: marker.lng, direccion })
    onCerrar()
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[200] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl">
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-ink-primary">📍 Seleccionar ubicación en el mapa</h3>
            <button onClick={onCerrar} className="text-ink-muted hover:text-ink-primary text-lg leading-none">✕</button>
          </div>

          {!isLoaded ? (
            <div className="h-96 flex items-center justify-center bg-surface-50 rounded-xl border border-surface-200">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-sm text-ink-muted">Cargando mapa...</p>
              </div>
            </div>
          ) : (
            <>
              {/* SearchBox tipo Google Maps — sugerencias en tiempo real */}
              <StandaloneSearchBox onLoad={setSearchBox} onPlacesChanged={onPlacesChanged}>
                <input
                  type="text"
                  placeholder="🔍 Buscar lugar, calle o Plus Code..."
                  className="w-full border border-surface-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-blue-400 shadow-sm"
                />
              </StandaloneSearchBox>
              <p className="text-xs text-ink-secondary">
                Escribe y selecciona de las sugerencias, o toca el mapa directamente.
              </p>
              <GoogleMap
                mapContainerStyle={{ width: '100%', height: '340px', borderRadius: '12px' }}
                center={marker || initialCenter || CUENCA}
                zoom={14}
                onClick={handleMapClick}
                onLoad={setMapRef}
                options={{ styles: MAP_SIMPLE, streetViewControl: false, mapTypeControl: false, fullscreenControl: false }}
              >
                {marker && <Marker position={marker} draggable onDragEnd={handleDragEnd} />}
              </GoogleMap>
            </>
          )}

          {marker ? (
            <div className="p-2 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700">
              📍 {direccion || `${marker.lat.toFixed(6)}, ${marker.lng.toFixed(6)}`}
            </div>
          ) : (
            <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
              Toca el mapa para colocar el marcador
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={handleConfirmar} disabled={!marker}
              className="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl disabled:opacity-50 hover:bg-blue-700 transition-colors">
              ✓ Confirmar ubicación
            </button>
            <button onClick={onCerrar}
              className="px-4 py-2.5 border border-surface-200 text-ink-secondary text-sm rounded-xl hover:bg-surface-50">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Imagen segura ─────────────────────────────────────────────────────────────

function ImagenSegura({ src, alt, className, mostrarError = false }) {
  const [error, setError]     = useState(false)
  const [cargando, setCargando] = useState(true)

  if (error && mostrarError) {
    return (
      <div className="w-full h-24 bg-red-50 border border-red-200 rounded-lg flex items-center justify-center">
        <p className="text-xs text-red-500">⚠️ No se pudo cargar la imagen. Verifica la URL.</p>
      </div>
    )
  }
  if (error) return null

  return (
    <div className="relative">
      {cargando && <div className="absolute inset-0 bg-surface-100 rounded-lg animate-pulse" />}
      <img
        src={src} alt={alt} className={className}
        onLoad={() => setCargando(false)}
        onError={() => { setError(true); setCargando(false) }}
        style={{ display: cargando ? 'none' : 'block' }}
        referrerPolicy="no-referrer"
      />
    </div>
  )
}
