import { useState, useEffect, useCallback } from 'react'
import { Search, Users, Shield, Map as MapIcon, UserPlus, UserCheck, X, Loader2, MapPin, FolderPlus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ZonaPanel, { getCoordsZona } from '../components/zonas/ZonaPanel'
import { PageLoader } from '../components/ui/Loader'
import { dashboardService } from '../services/dashboardService'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'
import { CANTON_TO_PROV, cantonesDe, PROVINCIAS } from '../data/ecuadorGeo'

/**
 * Mapeo directo: cada grupo del backend = una comunidad.
 * Separación estricta por grupo_id — sin comunidades virtuales.
 * Esto garantiza aislamiento real de chats, alertas, usuarios e historial.
 */
function mapearGruposDirecto(zonas) {
  return zonas.map(zona => {
    const usuarios = zona.usuarios || []
    const nombreKey = (zona.nombre || '').toLowerCase()
    const esCanton  = Object.prototype.hasOwnProperty.call(CANTON_TO_PROV, nombreKey)
    return {
      id:           zona.id,
      nombre:       zona.nombre || 'Sin nombre',
      provincia:    zona.provincia || (esCanton ? CANTON_TO_PROV[nombreKey] : ''),
      ciudad:       zona.ciudad   || zona.canton || (esCanton ? zona.nombre : ''),
      canton:       zona.canton   || '',
      parroquia:    zona.parroquia || '',
      latitud:      zona.latitud,
      longitud:     zona.longitud,
      esCanton,
      usuarios,
      totalUsuarios: usuarios.length,
      admins:       usuarios.filter(u => u.rol === 'ADMIN' || u.rol === 'SUPER_ADMIN').length,
      users:        usuarios.filter(u => u.rol === 'USER').length,
    }
  }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
}

export default function ZonasPage() {
  const { user: superAdmin } = useAuth()
  const [zonas,        setZonas]        = useState([])
  const [loading,      setLoading]      = useState(true)
  const [query,        setQuery]        = useState('')
  const [modalUsuario,     setModalUsuario]     = useState(false)
  const [usuarioContexto,  setUsuarioContexto]  = useState(null)
  const [modalAdmin,       setModalAdmin]       = useState(false)
  const [adminContexto,    setAdminContexto]    = useState(null)
  const [modalCrearGrupo,  setModalCrearGrupo]  = useState(false)
  const [filtroProv,      setFiltroProv]      = useState('')     // filtro rápido por provincia
  const navigate = useNavigate()

  const cargar = useCallback(async () => {
    setLoading(true)
    try { setZonas(await dashboardService.getZonas()) }
    catch { toast.error('Error al cargar zonas') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  // Mapeo directo: 1 grupo backend = 1 comunidad (separación estricta por grupo_id)
  const comunidades = mapearGruposDirecto(zonas)

  // Provincias que efectivamente tienen datos (para el filtro)
  const provinciasConDatos = [...new Set(comunidades.map(c => c.provincia).filter(Boolean))].sort()

  const filtradas = comunidades.filter(c => {
    const q = query.toLowerCase()
    const matchTexto = !q
      || c.nombre?.toLowerCase().includes(q)
      || c.provincia?.toLowerCase().includes(q)
      || c.ciudad?.toLowerCase().includes(q)
    const matchProv = !filtroProv || c.provincia === filtroProv
    return matchTexto && matchProv
  })

  // Usar los conteos de comunidades (ya computados) en vez del raw zonas
  const totalUsuarios = comunidades.reduce((acc, c) => acc + c.totalUsuarios, 0)
  const totalAdmins   = comunidades.reduce((acc, c) => acc + c.admins, 0)

  // ── Jerarquía 3 niveles: Provincia → Ciudad → [Comunidades] ──────────────
  const porProvincia = filtradas.reduce((acc, c) => {
    const prov = (c.provincia || 'Sin ubicación').trim()
    const ciu  = (c.ciudad   || 'Sin ciudad').trim()
    if (!acc[prov]) acc[prov] = {}
    if (!acc[prov][ciu]) acc[prov][ciu] = []
    acc[prov][ciu].push(c)
    return acc
  }, {})
  const provinciasOrdenadas = Object.entries(porProvincia)
    .sort(([a], [b]) => a.localeCompare(b))

  const handleAgregarUsuario = useCallback((contexto) => {
    setUsuarioContexto(contexto)
    setModalUsuario(true)
  }, [])

  const handleAgregarAdmin = useCallback((contexto) => {
    setAdminContexto(contexto)
    setModalAdmin(true)
  }, [])

  const handleVerEnMapa = (zona, coords) => {
    const params = new URLSearchParams({
      lat:  coords.lat.toString(),
      lng:  coords.lng.toString(),
      zoom: '14',
      zona: zona.nombre || '',
    })
    navigate(`/mapa?${params.toString()}`)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Resumen */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Comunidades', value: comunidades.length, icon: MapIcon, color: 'text-brand-600 bg-brand-50 border-brand-200' },
          { label: 'Admins',      value: totalAdmins,        icon: Shield, color: 'text-blue-600  bg-blue-50  border-blue-200'  },
          { label: 'Usuarios',    value: totalUsuarios,      icon: Users,  color: 'text-purple-600 bg-purple-50 border-purple-200' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${color}`}>
              <Icon size={18} />
            </div>
            <div>
              <p className="text-2xl font-bold text-ink-primary tabular-nums">
                {loading ? '…' : value}
              </p>
              <p className="text-xs text-ink-secondary">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Buscador + filtro provincia + Crear Admin */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-40">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" placeholder="Buscar comunidad…"
                 value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        {provinciasConDatos.length > 1 && (
          <select
            className="input text-xs shrink-0 w-auto"
            value={filtroProv}
            onChange={e => setFiltroProv(e.target.value)}
          >
            <option value="">Todas las provincias</option>
            {provinciasConDatos.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        )}
        <button
          onClick={() => setModalCrearGrupo(true)}
          className="shrink-0 text-xs py-2 px-3 flex items-center gap-1.5 rounded-lg
                     bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition-colors"
        >
          <FolderPlus size={14} />
          <span className="hidden sm:inline">Nuevo grupo</span>
        </button>
      </div>
      <p className="text-xs text-ink-muted flex items-center gap-1.5">
        <Shield size={12} className="text-orange-500" />
        Flujo: <strong>Nuevo grupo</strong> → <strong>Asignar admin</strong> (botón naranja en cada grupo) → <strong>Agregar usuarios</strong>
      </p>

      {/* Nota sobre mapa */}
      {!loading && filtradas.some(z => getCoordsZona(z)) && (
        <p className="text-xs text-ink-muted flex items-center gap-1.5">
          <MapIcon size={12} className="text-brand-500" />
          Las zonas con coordenadas muestran el botón "Ver en mapa" para centrar la vista.
        </p>
      )}

      {/* Lista jerárquica: Provincia → Ciudad → Comunidades */}
      {loading ? <PageLoader /> : (
        <div className="space-y-4">

          {provinciasOrdenadas.map(([prov, ciudades]) => (
            <div key={prov} className="pb-1">

              {/* ── Nivel 1: PROVINCIA ───────────────────────────────────── */}
              <div className="flex items-center gap-2 mb-3">
                <div className="w-3 h-3 rounded-full bg-brand-600 shrink-0" />
                <p className="text-sm font-bold text-brand-700 uppercase tracking-widest">
                  {prov}
                </p>
                <div className="flex-1 h-px bg-brand-200" />
              </div>

              {/* ── Nivel 2: Ciudades dentro de la provincia ─────────────── */}
              <div className="space-y-3 ml-2">
                {Object.entries(ciudades)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([ciu, coms]) => (
                    <div key={ciu} className="ml-2">

                      {/* Ciudad */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-2 h-2 rounded-full bg-surface-400 shrink-0" />
                        <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                          {ciu}
                        </p>
                        <div className="flex-1 h-px bg-surface-200" />
                        <span className="text-xs text-ink-muted shrink-0">
                          {coms.length} comunidad{coms.length !== 1 ? 'es' : ''}
                        </span>
                      </div>

                      {/* ── Nivel 3: Comunidades/sectores (ZonaPanel) ────── */}
                      <div className="space-y-2 pl-3 border-l-2 border-surface-100 ml-1">
                        {coms.map((c, i) => (
                          <ZonaPanel
                            key={`${c.id}-${c.nombre}-${i}`}
                            zona={c}
                            onVerEnMapa={handleVerEnMapa}
                            onRefresh={cargar}
                            onAgregarAdmin={handleAgregarAdmin}
                            onAgregarUsuario={handleAgregarUsuario}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}

          {filtradas.length === 0 && (
            <div className="text-center py-12 text-ink-muted">
              <div className="w-14 h-14 bg-surface-100 border border-surface-200 rounded-full
                              flex items-center justify-center mx-auto mb-3">
                <MapIcon size={24} className="text-ink-muted" />
              </div>
              <p className="font-medium text-ink-secondary">No se encontraron comunidades</p>
              <p className="text-xs mt-1">Intenta con otro término de búsqueda</p>
            </div>
          )}
        </div>
      )}

      {/* Modal crear grupo vacío */}
      {modalCrearGrupo && (
        <CrearGrupoModal
          superAdminId={superAdmin.id}
          onClose={() => setModalCrearGrupo(false)}
          onCreado={() => { setModalCrearGrupo(false); cargar() }}
        />
      )}

      {/* Modal crear administrador — siempre con contexto de zona */}
      {modalAdmin && (
        <CrearAdminModal
          zonas={zonas}
          superAdminId={superAdmin.id}
          contexto={adminContexto}
          onClose={() => { setModalAdmin(false); setAdminContexto(null) }}
          onCreado={() => { setModalAdmin(false); setAdminContexto(null); cargar() }}
        />
      )}

      {/* Modal crear usuario (con o sin contexto de comunidad pre-cargado) */}
      {modalUsuario && (
        <CrearUsuarioModal
          zonas={zonas}
          superAdminId={superAdmin.id}
          onClose={() => { setModalUsuario(false); setUsuarioContexto(null) }}
          onCreado={() => { setModalUsuario(false); setUsuarioContexto(null); cargar() }}
          contexto={usuarioContexto}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Componentes compartidos: dropdowns geográficos
// ─────────────────────────────────────────────────────────────────────────────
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

/** Encuentra el admin que mejor coincide con la ubicación dada */
function encontrarMejorAdmin(todosAdmins, provincia, ciudad, comunidad) {
  if (!todosAdmins.length) return null
  let mejor = null; let mejorScore = -1
  for (const adm of todosAdmins) {
    const inf = (adm.informacion || '').toLowerCase()
    let score = 0
    if (provincia && inf.includes(provincia.toLowerCase())) score += 3
    if (ciudad    && inf.includes(ciudad.toLowerCase()))    score += 2
    if (comunidad && inf.includes(comunidad.toLowerCase())) score += 1
    if (score > mejorScore) { mejorScore = score; mejor = adm }
  }
  return mejorScore >= 0 ? mejor : (todosAdmins[0] ?? null)
}

// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// Modal: Crear nuevo grupo/comunidad vacío
// ─────────────────────────────────────────────────────────────────────────────
function CrearGrupoModal({ superAdminId, onClose, onCreado }) {
  const [form, setForm] = useState({
    nombreGrupo: '',
    provincia:   '',
    ciudad:      '',
    parroquia:   '',
  })
  const [guardando,  setGuardando]  = useState(false)
  const [errorMsg,   setErrorMsg]   = useState('')

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleProvinciaChange = (prov) => {
    set('provincia', prov)
    set('ciudad', '')
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.nombreGrupo.trim()) { setErrorMsg('El nombre del grupo es obligatorio'); return }
    if (!form.provincia)          { setErrorMsg('Selecciona una provincia'); return }
    if (!form.ciudad)             { setErrorMsg('Selecciona una ciudad / cantón'); return }
    setErrorMsg('')
    setGuardando(true)
    try {
      await dashboardService.crearGrupo({
        nombreGrupo: form.nombreGrupo.trim(),
        provincia:   form.provincia,
        ciudad:      form.ciudad,
        canton:      form.ciudad,
        parroquia:   form.parroquia.trim() || undefined,
      }, superAdminId)
      toast.success(`Grupo "${form.nombreGrupo}" creado correctamente`)
      onCreado?.()
    } catch (err) {
      const msg = err.response?.data
      setErrorMsg(typeof msg === 'string' ? msg : 'Error al crear el grupo')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!guardando ? onClose : undefined} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">

        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-center">
              <FolderPlus size={15} className="text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">Nuevo grupo / comunidad</h3>
              <p className="text-xs text-ink-muted">Se crea vacío — luego puedes agregar o mover usuarios</p>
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

          {/* Nombre */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Nombre de la comunidad <span className="text-red-500">*</span>
            </label>
            <input
              className="input text-sm w-full"
              placeholder="Ej: El Valle, San Pedro, Bellavista…"
              value={form.nombreGrupo}
              onChange={e => set('nombreGrupo', e.target.value)}
              required
            />
          </div>

          {/* Provincia */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Provincia <span className="text-red-500">*</span>
            </label>
            <SelectProvincia
              value={form.provincia}
              onChange={handleProvinciaChange}
              required
            />
          </div>

          {/* Ciudad/Cantón */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Ciudad / Cantón <span className="text-red-500">*</span>
            </label>
            <SelectCanton
              value={form.ciudad}
              onChange={v => set('ciudad', v)}
              provincia={form.provincia}
              required
            />
          </div>

          {/* Parroquia (opcional) */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">
              Parroquia / Sector <span className="text-ink-muted font-normal">(opcional)</span>
            </label>
            <input
              className="input text-sm w-full"
              placeholder="Ej: Racar, San Blas, Misicata…"
              value={form.parroquia}
              onChange={e => set('parroquia', e.target.value)}
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}
        </form>

        {/* Acciones */}
        <div className="flex justify-end gap-2 px-5 pb-5">
          <button type="button" onClick={onClose} disabled={guardando}
            className="px-4 py-2 text-xs rounded-lg border border-surface-200 text-ink-secondary hover:bg-surface-50 disabled:opacity-40">
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={guardando || !form.nombreGrupo.trim() || !form.provincia || !form.ciudad}
            className="px-4 py-2 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white
                       font-semibold disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {guardando ? <><Loader2 size={13} className="animate-spin" /> Creando…</> : 'Crear grupo'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Crear nuevo administrador de zona
// ─────────────────────────────────────────────────────────────────────────────
function CrearAdminModal({ zonas, superAdminId, onClose, onCreado, contexto = null }) {
  // Si viene con contexto de zona, los campos de ubicación ya están definidos y son solo lectura
  const [form, setForm] = useState({
    nombre: '', apellido: '', correo: '', informacion: '',
    // Sólo se usan cuando NO hay contexto (caso legacy ya no expuesto en la UI)
    provincia: contexto?.provincia || '',
    ciudad:    contexto?.ciudad    || '',
    zona:      contexto?.comunidad || '',
  })
  const [guardando, setGuardando] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    setGuardando(true)
    try {
      // Si viene de contexto de zona → usar grupoId directo
      const grupoId = contexto?.zonaId ?? zonas.find(z =>
        z.nombre?.toLowerCase() === form.zona.toLowerCase()
      )?.id ?? 0

      const infoCompleta = [
        form.provincia ? `Provincia: ${form.provincia}` : null,
        form.ciudad    ? `Ciudad: ${form.ciudad}`        : null,
        form.zona      ? `Zona: ${form.zona}`            : null,
        form.informacion || null,
      ].filter(Boolean).join(' | ')

      const res = await dashboardService.crearAdministrador(
        { nombre: form.nombre, apellido: form.apellido, correo: form.correo,
          grupoId, informacion: infoCompleta },
        superAdminId
      )
      toast.success(res.mensaje || 'Administrador creado. Credenciales enviadas por correo.')
      onCreado()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al crear el administrador')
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
            <div className="w-8 h-8 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-center">
              <Shield size={15} className="text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">Crear administrador</h3>
              <p className="text-xs text-ink-muted">Contraseña temporal generada automáticamente</p>
            </div>
          </div>
          {!guardando && (
            <button onClick={onClose} className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
              <X size={14} className="text-ink-muted" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">

          {/* Banner de comunidad — cuando viene desde el panel de zona */}
          {contexto && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
              <Shield size={13} className="shrink-0 mt-0.5 text-blue-500" />
              <span>
                Asignando administrador a <strong>{contexto.comunidad}</strong>
                {contexto.ciudad    ? ` · ${contexto.ciudad}`    : ''}
                {contexto.provincia ? `, ${contexto.provincia}` : ''}
              </span>
            </div>
          )}

          {/* Datos personales */}
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Datos personales</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Nombre *</label>
              <input className="input" value={form.nombre} required
                     onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Apellido</label>
              <input className="input" value={form.apellido}
                     onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Correo electrónico *</label>
            <input className="input" type="email" value={form.correo} required
                   onChange={e => setForm(f => ({ ...f, correo: e.target.value }))} />
          </div>

          {/* Info adicional */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Información adicional</label>
            <textarea className="input resize-none" rows={2} value={form.informacion}
                      placeholder="Cargo, teléfono, notas…"
                      onChange={e => setForm(f => ({ ...f, informacion: e.target.value }))} />
          </div>

          <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
            <Shield size={13} className="shrink-0 mt-0.5 text-amber-500" />
            <span>El administrador recibirá sus credenciales por correo y deberá cambiar su contraseña al primer acceso.</span>
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={guardando}
                    className="btn-secondary flex-1 justify-center py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
                    className="btn-primary flex-1 justify-center py-2 text-xs disabled:opacity-60">
              {guardando ? <><Loader2 size={13} className="animate-spin" /> Creando…</> : 'Crear administrador'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers para extraer campo de informacion "Clave: valor | ..."
// ─────────────────────────────────────────────────────────────────────────────
function extraerInfo(informacion, clave) {
  if (!informacion) return ''
  for (const parte of informacion.split('|')) {
    const p = parte.trim()
    const idx = p.indexOf(':')
    if (idx > 0 && p.slice(0, idx).trim().toLowerCase() === clave.toLowerCase())
      return p.slice(idx + 1).trim()
  }
  return ''
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Crear nuevo usuario dentro de una comunidad específica
// Siempre se abre desde el botón "Agregar" de un ZonaPanel (contexto obligatorio)
// ─────────────────────────────────────────────────────────────────────────────
function CrearUsuarioModal({ zonas, superAdminId, onClose, onCreado, contexto = null }) {
  const [form, setForm] = useState({
    nombre:      '',
    apellido:    '',
    correo:      '',
    informacion: '',
    // Ubicación pre-cargada desde la comunidad (read-only si viene de contexto)
    provincia: contexto?.provincia || '',
    ciudad:    contexto?.ciudad    || '',
    comunidad: contexto?.comunidad || '',
  })
  const [guardando, setGuardando] = useState(false)

  // Todos los admins de todas las zonas (para búsqueda global)
  const todosAdmins = zonas.flatMap(z =>
    (z.usuarios || [])
      .filter(u => u.rol === 'ADMIN')
      .map(u => ({ ...u, zonaId: z.id, zonaNombre: z.nombre }))
  )

  // Admin auto-asignado: si viene de contexto usa el de la comunidad específica.
  // Si la comunidad no tiene admin → null (no buscar en otras zonas para evitar
  // que usuarios queden asignados a grupos incorrectos).
  const adminAsignado = (() => {
    if (contexto?.admins?.length > 0) {
      return { ...contexto.admins[0], zonaId: contexto.zonaId }
    }
    if (contexto) return null   // comunidad sin admin → bloquear creación
    return encontrarMejorAdmin(todosAdmins, form.provincia, form.ciudad, form.comunidad)
  })()

  const handleProvinciaChange = (prov) => {
    const tienesCanton = cantonesDe(prov).includes(form.ciudad)
    setForm(f => ({ ...f, provincia: prov, ciudad: tienesCanton ? f.ciudad : '' }))
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!form.provincia) { toast.error('Selecciona la provincia'); return }
    if (!form.ciudad)    { toast.error('Selecciona la ciudad / cantón'); return }
    if (!adminAsignado)  { toast.error('No hay administrador disponible para esta zona'); return }
    setGuardando(true)
    try {
      const infoCompleta = [
        `Provincia: ${form.provincia}`,
        `Ciudad: ${form.ciudad}`,
        form.comunidad ? `Comunidad/Sector: ${form.comunidad}` : null,
        adminAsignado.zonaNombre ? `Zona: ${adminAsignado.zonaNombre}` : null,
        form.informacion || null,
      ].filter(Boolean).join(' | ')

      const grupoId = adminAsignado.zonaId ?? 0

      const res = await dashboardService.crearAdministrador(
        { nombre: form.nombre, apellido: form.apellido, correo: form.correo,
          grupoId, informacion: infoCompleta, rol: 'USER' },
        superAdminId
      )
      toast.success(res.mensaje || 'Usuario creado. Credenciales enviadas por correo.')
      onCreado()
    } catch (err) {
      const msg = err.response?.data
      toast.error(typeof msg === 'string' ? msg : 'Error al crear el usuario')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={!guardando ? onClose : undefined} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">

        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-50 border border-brand-200 rounded-lg flex items-center justify-center">
              <UserPlus size={15} className="text-brand-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">Crear usuario</h3>
              <p className="text-xs text-ink-muted">Contraseña temporal generada automáticamente</p>
            </div>
          </div>
          {!guardando && (
            <button onClick={onClose} className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center">
              <X size={14} className="text-ink-muted" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3">

          {/* Banner comunidad — visible siempre que haya contexto */}
          {contexto && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-brand-50 border border-brand-200 rounded-xl text-xs text-brand-700">
              <MapPin size={13} className="shrink-0 mt-0.5 text-brand-500" />
              <span>
                Creando en <strong>{contexto.comunidad}</strong>
                {contexto.ciudad    ? ` · ${contexto.ciudad}`    : ''}
                {contexto.provincia ? `, ${contexto.provincia}` : ''}
              </span>
            </div>
          )}

          {/* Bloqueo — comunidad sin administrador */}
          {contexto && !adminAsignado && (
            <div className="flex items-start gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              <span className="shrink-0 text-base leading-none mt-0.5">⚠️</span>
              <span>
                <strong>Esta comunidad no tiene administrador.</strong>{' '}
                Primero crea un <strong>Administrador</strong> en esta zona para luego poder registrar usuarios.
              </span>
            </div>
          )}

          {/* ── Datos personales ───────────────────────────────────── */}
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Datos personales</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Nombre *</label>
              <input className="input" value={form.nombre} required
                     onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">Apellido</label>
              <input className="input" value={form.apellido}
                     onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Correo electrónico *</label>
            <input className="input" type="email" value={form.correo} required
                   onChange={e => setForm(f => ({ ...f, correo: e.target.value }))} />
          </div>

          {/* ── Ubicación geográfica ───────────────────────────────── */}
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest pt-1">Ubicación geográfica</p>
          {contexto ? (
            /* Viene desde una comunidad: campos bloqueados y pre-cargados */
            <div className="rounded-xl border border-surface-200 overflow-hidden">
              {[
                ['Provincia',  form.provincia],
                ['Cantón',     form.ciudad],
                ['Comunidad',  form.comunidad],
              ].filter(([, v]) => v).map(([label, val], idx, arr) => (
                <div key={label} className={`flex justify-between px-3 py-2 ${idx < arr.length - 1 ? 'border-b border-surface-100' : ''}`}>
                  <span className="text-xs text-ink-secondary">{label}</span>
                  <span className="text-xs font-medium text-ink-primary">{val}</span>
                </div>
              ))}
            </div>
          ) : (
            /* Sin contexto: dropdowns libres */
            <>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Provincia *</label>
                <SelectProvincia value={form.provincia} required disabled={guardando}
                                 onChange={handleProvinciaChange} />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Ciudad / Cantón *</label>
                <SelectCanton value={form.ciudad} required disabled={guardando} provincia={form.provincia}
                              onChange={v => setForm(f => ({ ...f, ciudad: v }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">Comunidad / Sector</label>
                <input className="input" placeholder="ej. Bellavista, San Blas…" value={form.comunidad}
                       onChange={e => setForm(f => ({ ...f, comunidad: e.target.value }))} />
              </div>
            </>
          )}

          {/* ── Administrador asignado (automático, no editable) ────── */}
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest pt-1">Administrador asignado</p>
          {adminAsignado ? (
            <div className="flex items-center gap-2.5 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl">
              <div className="w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center
                              text-xs font-bold text-blue-700 shrink-0">
                {adminAsignado.nombre?.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink-primary truncate">
                  {adminAsignado.nombre}{adminAsignado.apellido ? ` ${adminAsignado.apellido}` : ''}
                </p>
                <p className="text-[11px] text-ink-secondary truncate">{adminAsignado.correo}</p>
              </div>
              <span className="text-[10px] bg-blue-100 text-blue-700 border border-blue-200
                               px-2 py-0.5 rounded-full shrink-0 font-medium">
                Auto
              </span>
            </div>
          ) : (
            <div className="px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
              No hay administrador registrado para esta zona. Crea un administrador primero.
            </div>
          )}

          {/* Info adicional */}
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1">Información adicional</label>
            <textarea className="input resize-none" rows={2} value={form.informacion}
                      placeholder="Dirección, teléfono, notas…"
                      onChange={e => setForm(f => ({ ...f, informacion: e.target.value }))} />
          </div>

          <div className="flex items-start gap-2 px-3 py-2.5 bg-brand-50 border border-brand-200 rounded-xl text-xs text-brand-700">
            <UserCheck size={13} className="shrink-0 mt-0.5 text-brand-500" />
            <span>El usuario recibirá su correo y contraseña temporal por email.</span>
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={guardando}
                    className="btn-secondary flex-1 justify-center py-2 text-xs">
              Cancelar
            </button>
            <button type="submit" disabled={guardando || !adminAsignado}
                    className="btn-primary flex-1 justify-center py-2 text-xs disabled:opacity-60">
              {guardando ? <><Loader2 size={13} className="animate-spin" /> Creando…</> : 'Crear usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
