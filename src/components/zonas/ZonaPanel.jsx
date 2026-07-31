import { useState, useEffect, useMemo } from 'react'
import {
  ChevronDown, ChevronUp, Users, MapPin, MoreVertical,
  KeyRound, Trash2, UserMinus, UserPlus, Pencil, X,
  Loader2, Building2, Info, Eye, Shield,
} from 'lucide-react'
import Badge from '../ui/Badge'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import toast from 'react-hot-toast'
import { cantonesDe, PROVINCIAS, CANTON_TO_PROV } from '../../data/ecuadorGeo'

// Dropdowns geográficos (locales para no crear dependencia circular con ZonasPage)
function SelectProvincia({ value, onChange, required, disabled }) {
  return (
    <select className="input text-xs" value={value} required={required} disabled={disabled}
            onChange={e => onChange(e.target.value)}>
      <option value="">Seleccionar provincia…</option>
      {PROVINCIAS.map(p => <option key={p} value={p}>{p}</option>)}
    </select>
  )
}
function SelectCanton({ value, onChange, provincia, required, disabled }) {
  const cantons = cantonesDe(provincia)
  return (
    <select className="input text-xs" value={value} required={required}
            disabled={disabled || !provincia}
            onChange={e => onChange(e.target.value)}>
      <option value="">{provincia ? 'Seleccionar cantón…' : 'Primero selecciona provincia'}</option>
      {cantons.map(c => <option key={c} value={c}>{c}</option>)}
    </select>
  )
}

// ─── Helper local para extraer valor del campo informacion "Clave: valor | …" ──
function extraerInfoLocal(informacion, clave) {
  if (!informacion) return ''
  for (const parte of String(informacion).split('|')) {
    const p   = parte.trim()
    const idx = p.indexOf(':')
    if (idx > 0 && p.slice(0, idx).trim().toLowerCase() === clave.toLowerCase())
      return p.slice(idx + 1).trim()
  }
  return ''
}

// Coordenadas por defecto para zonas del Azuay / Cañar
const COORDS_ZONA = {
  'cuenca':               { lat: -2.9001, lng: -79.0059 },
  'oña':                  { lat: -3.4677, lng: -79.1519 },
  'sígsig':               { lat: -3.0583, lng: -78.7959 },
  'sigsig':               { lat: -3.0583, lng: -78.7959 },
  'girón':                { lat: -3.1585, lng: -79.1498 },
  'giron':                { lat: -3.1585, lng: -79.1498 },
  'paute':                { lat: -2.7775, lng: -78.7632 },
  'azogues':              { lat: -2.7395, lng: -78.8466 },
  'gualaceo':             { lat: -2.8928, lng: -78.7732 },
  'chordeleg':            { lat: -3.0000, lng: -78.7833 },
  'santa isabel':         { lat: -3.2906, lng: -79.2891 },
  'nabón':                { lat: -3.3600, lng: -79.0700 },
  'nabon':                { lat: -3.3600, lng: -79.0700 },
  'pucará':               { lat: -3.0228, lng: -79.4414 },
  'pucara':               { lat: -3.0228, lng: -79.4414 },
  'camilo ponce enríquez':{ lat: -3.1550, lng: -79.6960 },
  'el pan':               { lat: -2.8200, lng: -78.6400 },
  'sevilla de oro':       { lat: -2.6820, lng: -78.6100 },
  'guachapala':           { lat: -2.7800, lng: -78.6800 },
  'el tambo':             { lat: -2.5106, lng: -78.9532 },
  'déleg':                { lat: -2.6812, lng: -78.9278 },
  'deleg':                { lat: -2.6812, lng: -78.9278 },
  'suscal':               { lat: -2.4515, lng: -78.9962 },
  'biblián':              { lat: -2.7183, lng: -78.8959 },
  'biblian':              { lat: -2.7183, lng: -78.8959 },
  'cañar':                { lat: -2.5590, lng: -78.9352 },
  'canar':                { lat: -2.5590, lng: -78.9352 },
  'la troncal':           { lat: -2.4186, lng: -79.3381 },
}

export function getCoordsZona(zona) {
  if (!zona) return null
  if (zona.latitud && zona.longitud) return { lat: Number(zona.latitud), lng: Number(zona.longitud) }
  const key = zona.nombre?.toLowerCase().trim() || ''
  return COORDS_ZONA[key] || null
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente principal: ZonaPanel
// ─────────────────────────────────────────────────────────────────────────────
export default function ZonaPanel({ zona, onVerEnMapa, onRefresh, onAgregarUsuario, onAgregarAdmin }) {
  const { user: superAdmin } = useAuth()
  const [open,       setOpen]       = useState(false)
  const [modalZona,  setModalZona]  = useState(false)  // editar info geográfica
  const [modalInfo,  setModalInfo]  = useState(false)  // ver detalle de la comunidad

  const admins = zona.usuarios?.filter(u => u.rol === 'ADMIN' || u.rol === 'SUPER_ADMIN') || []
  const users  = zona.usuarios?.filter(u => u.rol === 'USER') || []
  const coords = getCoordsZona(zona)
  const geoLabel = [zona.canton, zona.parroquia].filter(Boolean).join(' · ')

  return (
    <div className="card">
      {/* ── Cabecera de la comunidad ─────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        {/* Nombre + subtítulo (click → expandir) */}
        <button
          className="flex items-center gap-3 text-left flex-1 min-w-0"
          onClick={() => setOpen(o => !o)}
        >
          <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200
                          flex items-center justify-center text-brand-600 shrink-0">
            <Users size={18} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-ink-primary">{zona.nombre}</p>
            <p className="text-xs text-ink-secondary">
              {zona.provincia}{geoLabel ? ` · ${geoLabel}` : ''}
            </p>
          </div>
        </button>

        {/* Chips de conteo */}
        <div className="hidden sm:flex gap-1.5 text-xs shrink-0">
          <span className={`px-2 py-0.5 rounded-full border font-medium ${
            zona.admins === 0
              ? 'bg-red-50 text-red-700 border-red-300'
              : 'bg-blue-50 text-blue-700 border-blue-200'
          }`}>
            {zona.admins === 0 ? '⚠ Sin admin' : `${zona.admins} admin${zona.admins !== 1 ? 's' : ''}`}
          </span>
          <span className="bg-brand-50 text-brand-700 border border-brand-200 px-2 py-0.5 rounded-full">
            {zona.users} usuario{zona.users !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Ver en mapa */}
          {coords && (
            <button
              onClick={() => onVerEnMapa?.(zona, coords)}
              className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg
                         bg-surface-50 border border-surface-200 text-ink-secondary
                         hover:bg-brand-50 hover:border-brand-200 hover:text-brand-700
                         transition-all duration-150"
              title="Centrar mapa en esta zona"
            >
              <MapPin size={13} />
              <span className="hidden sm:inline">Mapa</span>
            </button>
          )}

          {/* Información detallada */}
          <button
            onClick={() => setModalInfo(true)}
            className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg
                       bg-surface-50 border border-surface-200 text-ink-secondary
                       hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700
                       transition-all duration-150"
            title="Ver información detallada"
          >
            <Info size={13} />
            <span className="hidden sm:inline">Info</span>
          </button>

          {/* Editar zona */}
          <button
            onClick={() => setModalZona(true)}
            className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg
                       bg-surface-50 border border-surface-200 text-ink-secondary
                       hover:bg-amber-50 hover:border-amber-200 hover:text-amber-700
                       transition-all duration-150"
            title="Editar información geográfica de la zona"
          >
            <Pencil size={13} />
            <span className="hidden sm:inline">Editar</span>
          </button>

          {/* Asignar / Agregar administrador a esta comunidad */}
          {onAgregarAdmin && (
            <button
              onClick={() => onAgregarAdmin({
                zonaId:    zona.id,
                provincia: zona.provincia || '',
                ciudad:    zona.ciudad    || zona.canton || '',
                comunidad: zona.nombre    || '',
              })}
              title={zona.admins === 0 ? 'Asignar administrador (requerido antes de agregar usuarios)' : 'Agregar otro administrador'}
              className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg transition-all duration-150 ${
                zona.admins === 0
                  ? 'bg-orange-50 border border-orange-300 text-orange-700 hover:bg-orange-100 font-semibold'
                  : 'bg-surface-50 border border-surface-200 text-ink-secondary hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700'
              }`}
            >
              <Shield size={13} />
              <span className="hidden sm:inline">{zona.admins === 0 ? 'Asignar admin' : 'Admin'}</span>
            </button>
          )}

          {/* Agregar usuario directamente a esta comunidad */}
          {onAgregarUsuario && (
            <button
              onClick={zona.admins > 0 ? () => onAgregarUsuario({
                zonaId:    zona.id,
                provincia: zona.provincia || '',
                ciudad:    zona.ciudad    || zona.canton || '',
                comunidad: zona.nombre    || '',
                admins,
              }) : undefined}
              disabled={zona.admins === 0}
              title={zona.admins === 0
                ? 'Esta comunidad necesita un administrador antes de agregar usuarios'
                : 'Agregar usuario a esta comunidad'}
              className={`flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg transition-all duration-150 ${
                zona.admins === 0
                  ? 'bg-surface-50 border border-surface-200 text-ink-muted opacity-50 cursor-not-allowed'
                  : 'bg-surface-50 border border-surface-200 text-ink-secondary hover:bg-green-50 hover:border-green-200 hover:text-green-700'
              }`}
            >
              <UserPlus size={13} />
              <span className="hidden sm:inline">Agregar</span>
            </button>
          )}

          {/* Toggle expandir */}
          <button
            onClick={() => setOpen(o => !o)}
            className="p-1.5 text-ink-muted hover:text-ink-secondary transition-colors"
          >
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* ── Modales de la zona ───────────────────────────────────────────── */}
      {modalZona && (
        <EditarZonaModal
          zona={zona}
          superAdminId={superAdmin.id}
          onClose={() => setModalZona(false)}
          onSave={() => { setModalZona(false); onRefresh?.() }}
        />
      )}
      {modalInfo && (
        <InfoZonaModal
          zona={zona}
          admins={admins}
          users={users}
          onClose={() => setModalInfo(false)}
        />
      )}

      {/* ── Lista de usuarios (expandida) ────────────────────────────────── */}
      {open && (
        <div className="mt-4 space-y-2 animate-fade-in border-t border-surface-100 pt-4">
          {admins.length > 0 && (
            <>
              <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide mb-2">
                Administradores
              </p>
              {admins.map(u => (
                <UsuarioRow key={u.id} usuario={u} onRefresh={onRefresh} admins={admins} />
              ))}
            </>
          )}
          {users.length > 0 && (
            <>
              <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide mt-3 mb-2">
                Usuarios
              </p>
              {/* Se pasa la lista de admins para mostrar el admin asignado en el detalle */}
              {users.map(u => (
                <UsuarioRow key={u.id} usuario={u} onRefresh={onRefresh} admins={admins} />
              ))}
            </>
          )}
          {zona.totalUsuarios === 0 && (
            <p className="text-sm text-ink-muted text-center py-4">Sin usuarios registrados</p>
          )}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Fila de usuario con menú de acciones + detalle al hacer click
// ─────────────────────────────────────────────────────────────────────────────
function UsuarioRow({ usuario, onRefresh, admins = [] }) {
  const { user: superAdmin } = useAuth()
  const [menuOpen,          setMenuOpen]          = useState(false)
  const [procesando,        setProcesando]         = useState(false)
  const [modalEditar,       setModalEditar]        = useState(false)
  const [modalDetalle,      setModalDetalle]       = useState(false)
  const [modalCambiarGrupo, setModalCambiarGrupo]  = useState(false)
  const [modalEliminar,     setModalEliminar]      = useState(false)

  const isAdmin   = usuario.rol === 'ADMIN' || usuario.rol === 'SUPER_ADMIN'
  const isSuAdmin = usuario.rol === 'SUPER_ADMIN'

  const accion = async (fn, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return
    setMenuOpen(false)
    setProcesando(true)
    try {
      await fn()
      onRefresh?.()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al ejecutar la acción')
    } finally {
      setProcesando(false)
    }
  }

  const handleResetear = () => accion(
    () => dashboardService.resetearContrasena(usuario.id, superAdmin.id),
    `¿Resetear contraseña de ${usuario.nombre}? Se generará una contraseña temporal y se enviará a ${usuario.correo}.`
  )

  const handleEliminar = () => {
    setMenuOpen(false)
    setModalEliminar(true)
  }

  const confirmarEliminar = async (motivo) => {
    setModalEliminar(false)
    setProcesando(true)
    try {
      await dashboardService.eliminarUsuario(usuario.id, superAdmin.id, motivo)
      onRefresh?.()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al eliminar el usuario')
    } finally {
      setProcesando(false)
    }
  }

  const handleCambiarRol = () => {
    const nuevoRol = usuario.rol === 'ADMIN' ? 'USER' : 'ADMIN'
    const label    = usuario.rol === 'ADMIN' ? 'quitar rol de Administrador' : 'ascender a Administrador'
    accion(
      () => dashboardService.cambiarRol(usuario.id, nuevoRol, superAdmin.id),
      `¿Deseas ${label} a ${usuario.nombre}?`
    )
  }

  return (
    <>
      <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-surface-50
                      border border-surface-200 hover:border-surface-300 transition-colors">
        {/* Avatar + nombre — click abre el detalle del usuario */}
        <button
          className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
          onClick={() => setModalDetalle(true)}
          title="Ver información detallada"
        >
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0
            ${isAdmin
              ? 'bg-blue-50 text-blue-700 border border-blue-200'
              : 'bg-brand-50 text-brand-700 border border-brand-200'}`}
          >
            {usuario.nombre?.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink-primary truncate hover:text-brand-700 transition-colors">
              {usuario.nombre}{usuario.apellido ? ` ${usuario.apellido}` : ''}
            </p>
            <p className="text-xs text-ink-secondary truncate">{usuario.correo}</p>
          </div>
        </button>

        <Badge value={usuario.rol} />

        {/* Menú de acciones — reducido para SUPER_ADMIN (solo ver info y cambiar de grupo) */}
        <div className="relative">
          <button
            onClick={() => setMenuOpen(o => !o)}
            disabled={procesando}
            className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted
                       hover:bg-surface-200 hover:text-ink-secondary transition-colors disabled:opacity-40"
          >
            {procesando
              ? <Loader2 size={14} className="animate-spin" />
              : <MoreVertical size={14} />}
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-8 z-20 bg-white border border-surface-200 rounded-xl
                              shadow-lg py-1 min-w-[190px] text-sm">
                <button
                  onClick={() => { setMenuOpen(false); setModalDetalle(true) }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-surface-50 text-ink-primary"
                >
                  <Eye size={13} className="text-brand-600" />
                  Ver información
                </button>
                {!isSuAdmin && (
                  <>
                    <button
                      onClick={() => { setMenuOpen(false); setModalEditar(true) }}
                      className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-surface-50 text-ink-primary"
                    >
                      <Pencil size={13} className="text-ink-muted" />
                      Editar datos
                    </button>
                    <button
                      onClick={handleResetear}
                      className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-surface-50 text-ink-primary"
                    >
                      <KeyRound size={13} className="text-amber-600" />
                      Resetear contraseña
                    </button>
                    <button
                      onClick={handleCambiarRol}
                      className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-surface-50 text-ink-primary"
                    >
                      {usuario.rol === 'ADMIN'
                        ? <><UserMinus size={13} className="text-blue-600" /> Quitar rol de Admin</>
                        : <><UserPlus  size={13} className="text-blue-600" /> Ascender a Admin</>}
                    </button>
                  </>
                )}
                <button
                  onClick={() => { setMenuOpen(false); setModalCambiarGrupo(true) }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-surface-50 text-ink-primary"
                >
                  <Building2 size={13} className="text-orange-500" />
                  Cambiar de grupo
                </button>
                {!isSuAdmin && (
                  <>
                    <div className="border-t border-surface-100 my-1" />
                    <button
                      onClick={handleEliminar}
                      className="flex items-center gap-2.5 w-full px-3 py-2 hover:bg-red-50 text-red-600"
                    >
                      <Trash2 size={13} />
                      Eliminar usuario
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal detalle del usuario/admin */}
      {modalDetalle && (
        <DetalleUsuarioModal
          usuario={usuario}
          admins={admins}
          onClose={() => setModalDetalle(false)}
        />
      )}

      {/* Modal editar datos */}
      {modalEditar && (
        <EditarUsuarioModal
          usuario={usuario}
          superAdminId={superAdmin.id}
          onClose={() => setModalEditar(false)}
          onSave={() => { setModalEditar(false); onRefresh?.() }}
        />
      )}

      {/* Modal cambiar grupo */}
      {modalCambiarGrupo && (
        <CambiarGrupoModal
          usuario={usuario}
          superAdminId={superAdmin.id}
          onClose={() => setModalCambiarGrupo(false)}
          onSave={() => { setModalCambiarGrupo(false); onRefresh?.() }}
        />
      )}

      {modalEliminar && (
        <EliminarUsuarioModal
          usuario={usuario}
          onClose={() => setModalEliminar(false)}
          onConfirm={confirmarEliminar}
        />
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Seleccionar motivo de eliminación de usuario
// ─────────────────────────────────────────────────────────────────────────────
const MOTIVOS_ELIMINAR = [
  'Incumplimiento de normas de la comunidad',
  'Datos incorrectos o fraudulentos',
  'Solicitud del propio usuario',
  'Usuario duplicado',
  'Ya no pertenece a la zona',
]

function EliminarUsuarioModal({ usuario, onClose, onConfirm }) {
  const [seleccionado, setSeleccionado] = useState('')
  const [otroTexto,    setOtroTexto]    = useState('')
  const esOtro = seleccionado === 'otro'
  const motivoFinal = esOtro ? otroTexto.trim() : seleccionado

  const handleConfirmar = () => {
    if (!motivoFinal) return
    onConfirm(motivoFinal)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-200">
          <div className="flex items-center gap-2 text-red-600">
            <Trash2 size={18} />
            <span className="font-semibold text-base">Eliminar usuario</span>
          </div>
          <button onClick={onClose} className="text-ink-muted hover:text-ink-base">
            <X size={18} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-ink-muted">
            Estás eliminando a <span className="font-semibold text-ink-base">{usuario.nombre} {usuario.apellido ?? ''}</span>.
            Esta acción no se puede deshacer.
          </p>
          <p className="text-sm font-medium text-ink-base">Selecciona el motivo:</p>

          <div className="space-y-2">
            {MOTIVOS_ELIMINAR.map(m => (
              <label key={m} className="flex items-center gap-2 cursor-pointer text-sm text-ink-base">
                <input
                  type="radio"
                  name="motivo"
                  value={m}
                  checked={seleccionado === m}
                  onChange={() => setSeleccionado(m)}
                  className="accent-red-600"
                />
                {m}
              </label>
            ))}

            {/* Opción "Otro" */}
            <label className="flex items-center gap-2 cursor-pointer text-sm text-ink-base">
              <input
                type="radio"
                name="motivo"
                value="otro"
                checked={esOtro}
                onChange={() => setSeleccionado('otro')}
                className="accent-red-600"
              />
              Otro motivo…
            </label>

            {esOtro && (
              <textarea
                autoFocus
                rows={3}
                placeholder="Describe el motivo de eliminación"
                value={otroTexto}
                onChange={e => setOtroTexto(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm border border-surface-300 rounded-lg
                           focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
              />
            )}
          </div>
        </div>

        {/* Botones */}
        <div className="flex gap-2 justify-end px-5 py-4 border-t border-surface-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-surface-300
                       text-ink-muted hover:bg-surface-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirmar}
            disabled={!motivoFinal}
            className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white font-medium
                       hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Eliminar usuario
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Cambiar grupo de usuario — selección jerárquica con búsqueda
// ─────────────────────────────────────────────────────────────────────────────
function CambiarGrupoModal({ usuario, superAdminId, onClose, onSave }) {
  const [grupos,      setGrupos]      = useState([])
  const [cargando,    setCargando]    = useState(true)
  const [guardando,   setGuardando]   = useState(false)

  // Filtros jerárquicos
  const [provincia,   setProvincia]   = useState('')
  const [ciudad,      setCiudad]      = useState('')
  const [busqueda,    setBusqueda]    = useState('')
  const [grupoId,     setGrupoId]     = useState('')

  useEffect(() => {
    dashboardService.getGruposSimples(superAdminId)
      .then(data => setGrupos(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setCargando(false))
  }, [superAdminId])

  // Lista de provincias únicas de los grupos existentes
  const provincias = useMemo(() => {
    const set = new Set(grupos.map(g => g.provincia).filter(Boolean))
    return Array.from(set).sort()
  }, [grupos])

  // Lista de ciudades/cantones según provincia seleccionada
  const ciudades = useMemo(() => {
    if (!provincia) return []
    const set = new Set(
      grupos
        .filter(g => g.provincia === provincia)
        .map(g => g.ciudad || g.canton)
        .filter(Boolean)
    )
    return Array.from(set).sort()
  }, [grupos, provincia])

  // Grupos filtrados por provincia, ciudad y búsqueda de texto
  const gruposFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return grupos.filter(g => {
      if (provincia && g.provincia !== provincia) return false
      if (ciudad && g.ciudad !== ciudad && g.canton !== ciudad) return false
      if (q) {
        const haystack = [g.nombreGrupo, g.ciudad, g.canton, g.parroquia, g.provincia]
          .join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [grupos, provincia, ciudad, busqueda])

  // Resetear ciudad/grupo al cambiar provincia
  const handleProvincia = (v) => { setProvincia(v); setCiudad(''); setGrupoId(''); setBusqueda('') }
  const handleCiudad    = (v) => { setCiudad(v);    setGrupoId(''); setBusqueda('') }

  const handleGuardar = async () => {
    if (!grupoId) return
    setGuardando(true)
    try {
      await dashboardService.cambiarGrupo(usuario.id, Number(grupoId), superAdminId)
      toast.success(`${usuario.nombre} movido al nuevo grupo`)
      onSave?.()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al cambiar grupo')
    } finally {
      setGuardando(false)
    }
  }

  const grupoSeleccionado = grupos.find(g => String(g.id) === String(grupoId))

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md border border-surface-200 max-h-[90vh] flex flex-col">

        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 flex-shrink-0">
          <div>
            <h3 className="text-sm font-semibold text-ink-primary">Cambiar grupo</h3>
            <p className="text-xs text-ink-muted">{usuario.nombre} {usuario.apellido}</p>
          </div>
          <button onClick={onClose}
            className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
            <X size={14} className="text-ink-muted" />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="px-5 py-4 space-y-3 overflow-y-auto flex-1">
          {cargando ? (
            <p className="text-xs text-ink-secondary text-center py-6">Cargando grupos…</p>
          ) : (
            <>
              {/* 1. Provincia */}
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Provincia</label>
                <select className="input text-xs w-full" value={provincia} onChange={e => handleProvincia(e.target.value)}>
                  <option value="">Todas las provincias</option>
                  {provincias.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>

              {/* 2. Ciudad/Cantón */}
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Ciudad / Cantón</label>
                <select className="input text-xs w-full" value={ciudad}
                        disabled={!provincia}
                        onChange={e => handleCiudad(e.target.value)}>
                  <option value="">{provincia ? 'Todas las ciudades' : 'Primero selecciona provincia'}</option>
                  {ciudades.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* 3. Búsqueda libre */}
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Buscar zona / comunidad</label>
                <input
                  type="text"
                  placeholder="Ej: Bellavista, San Pedro, Racar…"
                  className="input text-xs w-full"
                  value={busqueda}
                  onChange={e => { setBusqueda(e.target.value); setGrupoId('') }}
                />
              </div>

              {/* 4. Lista de grupos filtrados */}
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Grupos disponibles
                  {gruposFiltrados.length > 0 && (
                    <span className="ml-1 text-ink-muted">({gruposFiltrados.length})</span>
                  )}
                </label>
                {gruposFiltrados.length === 0 ? (
                  <p className="text-xs text-ink-muted text-center py-3 border border-dashed border-surface-200 rounded-lg">
                    No se encontraron grupos con esos criterios
                  </p>
                ) : (
                  <div className="space-y-1 max-h-52 overflow-y-auto border border-surface-100 rounded-lg p-1">
                    {gruposFiltrados.map(g => (
                      <button
                        key={g.id}
                        onClick={() => setGrupoId(String(g.id))}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                          String(grupoId) === String(g.id)
                            ? 'bg-orange-50 border border-orange-300 text-orange-800'
                            : 'hover:bg-surface-50 border border-transparent text-ink-primary'
                        }`}
                      >
                        <span className="font-medium">{g.nombreGrupo}</span>
                        {(g.ciudad || g.canton) && (
                          <span className="text-ink-muted ml-1">
                            · {g.ciudad || g.canton}
                            {g.provincia && `, ${g.provincia}`}
                          </span>
                        )}
                        {g.parroquia && (
                          <span className="block text-ink-muted">{g.parroquia}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Grupo seleccionado */}
              {grupoSeleccionado && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-xs text-orange-800">
                  <span className="font-semibold">Seleccionado:</span>{' '}
                  {grupoSeleccionado.nombreGrupo}
                  {(grupoSeleccionado.ciudad || grupoSeleccionado.canton) && (
                    <> · {grupoSeleccionado.ciudad || grupoSeleccionado.canton}</>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Acciones */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-surface-100 flex-shrink-0">
          <button onClick={onClose}
            className="px-4 py-2 text-xs rounded-lg border border-surface-200 text-ink-secondary hover:bg-surface-50">
            Cancelar
          </button>
          <button
            onClick={handleGuardar}
            disabled={!grupoId || guardando}
            className="px-4 py-2 text-xs rounded-lg bg-orange-500 hover:bg-orange-600 text-white
                       font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {guardando ? 'Moviendo…' : 'Mover al grupo'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Información detallada de la comunidad/zona
// ─────────────────────────────────────────────────────────────────────────────
function InfoZonaModal({ zona, admins, users, onClose }) {
  const totalMostrar = zona.totalUsuarios ?? (admins.length + users.length)
  const adminsMostrar = zona.admins ?? admins.length
  const usersMostrar  = zona.users  ?? users.length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">

        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-50 border border-brand-200 rounded-lg flex items-center justify-center">
              <Info size={15} className="text-brand-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">{zona.nombre}</h3>
              <p className="text-xs text-ink-muted">Información de la comunidad</p>
            </div>
          </div>
          <button onClick={onClose}
            className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
            <X size={14} className="text-ink-muted" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">

          {/* Estadísticas */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-brand-50 border border-brand-200 rounded-xl px-2 py-3 text-center">
              <p className="text-xl font-bold text-brand-700">{totalMostrar}</p>
              <p className="text-[10px] text-brand-600 font-medium mt-0.5">Total</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-2 py-3 text-center">
              <p className="text-xl font-bold text-blue-700">{adminsMostrar}</p>
              <p className="text-[10px] text-blue-600 font-medium mt-0.5">Admins</p>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl px-2 py-3 text-center">
              <p className="text-xl font-bold text-purple-700">{usersMostrar}</p>
              <p className="text-[10px] text-purple-600 font-medium mt-0.5">Usuarios</p>
            </div>
          </div>

          {/* Ubicación geográfica */}
          <div>
            <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">Ubicación geográfica</p>
            <div className="rounded-xl border border-surface-200 overflow-hidden">
              {[
                ['Comunidad',  zona.nombre],
                ['Provincia',  zona.provincia],
                ['Ciudad',     zona.ciudad || zona.canton],
                ['Cantón',     zona.canton],
                ['Parroquia',  zona.parroquia],
              ].filter(([, v]) => v).map(([label, val], idx, arr) => (
                <div
                  key={label}
                  className={`flex items-center justify-between px-3 py-2.5 ${
                    idx < arr.length - 1 ? 'border-b border-surface-100' : ''
                  }`}
                >
                  <span className="text-xs text-ink-secondary">{label}</span>
                  <span className="text-xs font-medium text-ink-primary">{val}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Coordenadas GPS */}
          {(zona.latitud || zona.longitud) && (
            <div>
              <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">Coordenadas GPS</p>
              <div className="bg-surface-50 border border-surface-200 rounded-xl px-3 py-2.5 font-mono text-xs text-ink-secondary flex items-center gap-2">
                <MapPin size={12} className="text-brand-500 shrink-0" />
                {Number(zona.latitud).toFixed(4)}, {Number(zona.longitud).toFixed(4)}
              </div>
            </div>
          )}

          {/* Administradores de la comunidad */}
          {admins.length > 0 && (
            <div>
              <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">Administradores</p>
              <div className="space-y-1.5">
                {admins.map(a => {
                  const apellidoA = a.apellido || extraerInfoLocal(a.informacion, 'Apellido')
                  return (
                    <div key={a.id}
                      className="flex items-center gap-2.5 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl">
                      <div className="w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center
                                      text-xs font-bold text-blue-700 shrink-0">
                        {a.nombre?.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink-primary truncate">
                          {a.nombre}{apellidoA ? ` ${apellidoA}` : ''}
                        </p>
                        <p className="text-[11px] text-ink-secondary truncate">{a.correo}</p>
                      </div>
                      <Badge value={a.rol} />
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Detalle completo de un usuario o administrador
// ─────────────────────────────────────────────────────────────────────────────
function DetalleUsuarioModal({ usuario, admins = [], onClose }) {
  const esAdmin = usuario.rol === 'ADMIN' || usuario.rol === 'SUPER_ADMIN'
  const apellido = usuario.apellido || extraerInfoLocal(usuario.informacion, 'Apellido')

  // Datos geográficos: preferir campos directos del grupo (siempre actualizados),
  // con fallback al campo informacion para usuarios creados antes del fix.
  const provincia = usuario.provincia || extraerInfoLocal(usuario.informacion, 'Provincia')
  const ciudad    = usuario.ciudad    || extraerInfoLocal(usuario.informacion, 'Ciudad')
  const zona      = usuario.zona      || extraerInfoLocal(usuario.informacion, 'Zona')
  const comunidad = usuario.parroquia
                 || extraerInfoLocal(usuario.informacion, 'Comunidad/Sector')
                 || extraerInfoLocal(usuario.informacion, 'Comunidad')

  // Para usuarios regulares, mostrar el admin asignado de la misma comunidad
  const adminAsignado = !esAdmin && admins.length > 0 ? admins[0] : null

  const rolStyle = {
    SUPER_ADMIN: { bg: 'bg-purple-50 border-purple-200 text-purple-700', avatar: 'bg-purple-100 text-purple-700 border-purple-200' },
    ADMIN:       { bg: 'bg-blue-50   border-blue-200   text-blue-700',   avatar: 'bg-blue-100   text-blue-700   border-blue-200'   },
    USER:        { bg: 'bg-brand-50  border-brand-200  text-brand-700',  avatar: 'bg-brand-100  text-brand-700  border-brand-200'  },
  }
  const style     = rolStyle[usuario.rol] || rolStyle.USER
  const rolLabel  = { SUPER_ADMIN: 'Super Admin', ADMIN: 'Administrador', USER: 'Usuario' }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">

        {/* Botón cerrar */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-7 h-7 rounded-full hover:bg-surface-100
                     flex items-center justify-center z-10"
        >
          <X size={14} className="text-ink-muted" />
        </button>

        {/* Cabecera con avatar */}
        <div className="px-5 pt-6 pb-4 text-center border-b border-surface-100">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold
                           mx-auto mb-3 border-2 ${style.avatar}`}>
            {usuario.nombre?.charAt(0).toUpperCase()}
          </div>
          <h3 className="text-base font-semibold text-ink-primary leading-tight">
            {usuario.nombre}{apellido ? ` ${apellido}` : ''}
          </h3>
          <span className={`inline-flex mt-1.5 text-xs px-2.5 py-0.5 rounded-full border font-medium ${style.bg}`}>
            {rolLabel[usuario.rol] || usuario.rol}
          </span>
        </div>

        <div className="px-5 py-4 space-y-4">

          {/* Contacto */}
          <div>
            <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">Contacto</p>
            <div className="rounded-xl border border-surface-200 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2.5 border-b border-surface-100">
                <span className="text-xs text-ink-secondary shrink-0 w-20">Nombres</span>
                <span className="text-xs font-medium text-ink-primary truncate">{usuario.nombre || '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 border-b border-surface-100">
                <span className="text-xs text-ink-secondary shrink-0 w-20">Apellidos</span>
                <span className="text-xs font-medium text-ink-primary truncate">{apellido || '—'}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5 border-b border-surface-100">
                <span className="text-xs text-ink-secondary shrink-0 w-20">Correo</span>
                <span className="text-xs font-medium text-ink-primary truncate">{usuario.correo || '—'}</span>
              </div>
              {usuario.telefono ? (
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-xs text-ink-secondary shrink-0 w-20">Teléfono</span>
                  <span className="text-xs font-medium text-ink-primary">{usuario.telefono}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span className="text-xs text-ink-secondary shrink-0 w-20">Teléfono</span>
                  <span className="text-xs text-ink-muted">No registrado</span>
                </div>
              )}
            </div>
          </div>

          {/* Ubicación geográfica */}
          <div>
            <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">Ubicación</p>
            <div className="rounded-xl border border-surface-200 overflow-hidden">
              {[
                ['Grupo',      zona],
                ['Provincia',  provincia],
                ['Ciudad',     ciudad],
                ['Comunidad',  comunidad],
              ].filter(([, v]) => v).map(([label, val], idx, arr) => (
                <div
                  key={label}
                  className={`flex items-center justify-between px-3 py-2.5 ${
                    idx < arr.length - 1 ? 'border-b border-surface-100' : ''
                  }`}
                >
                  <span className="text-xs text-ink-secondary shrink-0 w-20">{label}</span>
                  <span className="text-xs font-medium text-ink-primary">{val}</span>
                </div>
              ))}
              {!zona && !provincia && !ciudad && !comunidad && (
                <div className="px-3 py-2.5 text-xs text-ink-muted">Sin información geográfica</div>
              )}
            </div>
          </div>

          {/* Admin asignado — solo para usuarios regulares */}
          {adminAsignado && (
            <div>
              <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-2">
                Administrador asignado
              </p>
              <div className="flex items-center gap-2.5 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl">
                <div className="w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center
                                text-xs font-bold text-blue-700 shrink-0">
                  {adminAsignado.nombre?.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-primary truncate">
                    {adminAsignado.nombre}
                    {(adminAsignado.apellido || extraerInfoLocal(adminAsignado.informacion, 'Apellido'))
                      ? ` ${adminAsignado.apellido || extraerInfoLocal(adminAsignado.informacion, 'Apellido')}`
                      : ''}
                  </p>
                  <p className="text-[11px] text-ink-secondary truncate">{adminAsignado.correo}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Editar detalles geográficos de la zona
// ─────────────────────────────────────────────────────────────────────────────
function EditarZonaModal({ zona, superAdminId, onClose, onSave }) {
  // ── Determinar si esta comunidad es en sí misma un cantón oficial ──────────
  // Si lo es, provincia/ciudad son valores FIJOS derivados del nombre.
  // NO se actualizan en el backend (evita contaminar otras comunidades del mismo grupo).
  const nombreKey     = (zona.nombre || '').toLowerCase()
  const esCanton      = zona.esCanton ?? Object.prototype.hasOwnProperty.call(CANTON_TO_PROV, nombreKey)

  // Inicializar desde zona.ciudad (calculado por agruparPorComunidad, community-specific)
  // y NO desde zona.canton (zone-level, compartido entre todas las comunidades del mismo grupo backend)
  const initialProvincia = zona.provincia || ''
  const initialCanton    = zona.ciudad || zona.canton || ''

  const [form, setForm] = useState({
    provincia: initialProvincia,
    canton:    initialCanton,
    parroquia: zona.parroquia || '',
    latitud:   zona.latitud   != null ? String(zona.latitud)  : '',
    longitud:  zona.longitud  != null ? String(zona.longitud) : '',
  })
  const [guardando, setGuardando] = useState(false)

  const handleProvinciaChange = (prov) => {
    const tienesCanton = cantonesDe(prov).includes(form.canton)
    setForm(f => ({ ...f, provincia: prov, canton: tienesCanton ? f.canton : '' }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    setGuardando(true)
    try {
      const detalles = {
        // Para comunidades-cantón: NO actualizar canton/provincia en el backend.
        // La ciudad/provincia se derivan SIEMPRE del nombre de la comunidad → inmunes a cambios.
        // Para otras comunidades: sí actualizar canton/provincia.
        ...(!esCanton && {
          provincia: form.provincia || null,
          ciudad:    form.canton    || null,
          canton:    form.canton    || null,
        }),
        parroquia: form.parroquia || null,
        latitud:   form.latitud  ? parseFloat(form.latitud)  : null,
        longitud:  form.longitud ? parseFloat(form.longitud) : null,
      }
      await dashboardService.actualizarDetallesZona(zona.id, detalles, superAdminId)
      toast.success('Zona actualizada correctamente')
      onSave()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al actualizar la zona')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!guardando ? onClose : undefined} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-center">
              <Pencil size={14} className="text-amber-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">Editar zona</h3>
              <p className="text-xs text-ink-muted">{zona.nombre}</p>
            </div>
          </div>
          {!guardando && (
            <button onClick={onClose}
              className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
              <X size={14} className="text-ink-muted" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Ubicación geográfica</p>

          {esCanton ? (
            /* Comunidad-cantón: provincia y ciudad son valores fijos derivados del nombre.
               Mostrar como solo lectura para evitar edición accidental. */
            <>
              <div className="rounded-xl border border-surface-200 bg-surface-50 overflow-hidden">
                <div className="flex justify-between px-3 py-2.5 border-b border-surface-100">
                  <span className="text-xs text-ink-secondary">Provincia</span>
                  <span className="text-xs font-semibold text-ink-primary">{form.provincia}</span>
                </div>
                <div className="flex justify-between px-3 py-2.5">
                  <span className="text-xs text-ink-secondary">Ciudad / Cantón</span>
                  <span className="text-xs font-semibold text-ink-primary">{form.canton}</span>
                </div>
              </div>
              <p className="text-[11px] text-ink-muted flex items-start gap-1.5">
                <MapPin size={11} className="text-brand-400 shrink-0 mt-0.5" />
                La comunidad <strong>{zona.nombre}</strong> es un cantón oficial. Su provincia y ciudad
                se determinan automáticamente y no requieren edición manual.
              </p>
            </>
          ) : (
            /* Comunidad no-cantón (barrio, sector, etc.): permite editar provincia y ciudad */
            <>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Provincia</label>
                <SelectProvincia value={form.provincia} disabled={guardando}
                                 onChange={handleProvinciaChange} />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Ciudad / Cantón</label>
                <SelectCanton value={form.canton} disabled={guardando} provincia={form.provincia}
                              onChange={v => setForm(f => ({ ...f, canton: v }))} />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Parroquia / Sector</label>
            <input className="input" placeholder="ej. El Sagrario, Bellavista…" value={form.parroquia}
                   onChange={e => setForm(f => ({ ...f, parroquia: e.target.value }))} />
          </div>

          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest pt-1">Coordenadas GPS</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Latitud</label>
              <input className="input font-mono text-xs" placeholder="-2.9001" value={form.latitud}
                     onChange={e => setForm(f => ({ ...f, latitud: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Longitud</label>
              <input className="input font-mono text-xs" placeholder="-79.0059" value={form.longitud}
                     onChange={e => setForm(f => ({ ...f, longitud: e.target.value }))} />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={guardando}
                    className="btn-secondary flex-1 justify-center py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
                    className="btn-primary flex-1 justify-center py-2 text-xs disabled:opacity-60">
              {guardando ? <><Loader2 size={13} className="animate-spin" /> Guardando…</> : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Editar datos básicos de un usuario (nombre, apellido, correo)
// ─────────────────────────────────────────────────────────────────────────────
function EditarUsuarioModal({ usuario, superAdminId, onClose, onSave }) {
  const [form,      setForm]      = useState({ nombre: usuario.nombre || '', apellido: usuario.apellido || '', correo: usuario.correo || '' })
  const [guardando, setGuardando] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    setGuardando(true)
    try {
      await dashboardService.editarUsuario(usuario.id, form, superAdminId)
      toast.success('Usuario actualizado correctamente')
      onSave()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al actualizar el usuario')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!guardando ? onClose : undefined} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100">
          <div className="flex items-center gap-2">
            <Pencil size={15} className="text-brand-600" />
            <h3 className="text-sm font-semibold text-ink-primary">Editar usuario</h3>
          </div>
          {!guardando && (
            <button onClick={onClose}
              className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
              <X size={14} className="text-ink-muted" />
            </button>
          )}
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Nombre</label>
            <input className="input" value={form.nombre}
                   onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Apellido</label>
            <input className="input" value={form.apellido}
                   onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Correo electrónico</label>
            <input className="input" type="email" value={form.correo}
                   onChange={e => setForm(f => ({ ...f, correo: e.target.value }))} required />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={guardando}
                    className="btn-secondary flex-1 justify-center py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
                    className="btn-primary flex-1 justify-center py-2 text-xs disabled:opacity-60">
              {guardando ? <><Loader2 size={13} className="animate-spin" /> Guardando…</> : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
