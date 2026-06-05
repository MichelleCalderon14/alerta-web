import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Search, Clock, History, Download, Shield, User, ChevronDown, ChevronUp } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import { dashboardService } from '../services/dashboardService'
import toast from 'react-hot-toast'

// Todas las acciones que el backend registra en LogAdmin
const ACCIONES = [
  'TODAS',
  'CREAR_ADMINISTRADOR',
  'CREAR_USUARIO',
  'CAMBIAR_ROL',
  'EDITAR_USUARIO',
  'RESETEAR_CONTRASENA',
  'ELIMINAR_USUARIO',
  'GENERAR_CODIGO',
  'RECHAZAR_SOLICITUD',
  'APROBAR_RECUPERACION_CONTRASENA',
  'CAMBIO_CONTRASENA_TEMPORAL',
]

const ACCION_LABEL = {
  CREAR_ADMINISTRADOR:             'Nuevo administrador',
  CREAR_USUARIO:                   'Nuevo usuario',
  CAMBIAR_ROL:                     'Cambio de rol',
  EDITAR_USUARIO:                  'Datos editados',
  RESETEAR_CONTRASENA:             'Contraseña restablecida',
  ELIMINAR_USUARIO:                'Usuario eliminado',
  GENERAR_CODIGO:                  'Código generado',
  RECHAZAR_SOLICITUD:              'Solicitud rechazada',
  APROBAR_RECUPERACION_CONTRASENA: 'Recuperación aprobada',
  CAMBIO_CONTRASENA_TEMPORAL:      'Contraseña actualizada',
}

const ACCION_ICONO = {
  CREAR_ADMINISTRADOR:             '👤',
  CREAR_USUARIO:                   '🆕',
  CAMBIAR_ROL:                     '🔄',
  EDITAR_USUARIO:                  '✏️',
  RESETEAR_CONTRASENA:             '🔑',
  ELIMINAR_USUARIO:                '🗑️',
  GENERAR_CODIGO:                  '🔐',
  RECHAZAR_SOLICITUD:              '❌',
  APROBAR_RECUPERACION_CONTRASENA: '✅',
  CAMBIO_CONTRASENA_TEMPORAL:      '🔒',
}

// Formatea "2026-05-14T18:42:00" → "14 may 2026, 18:42"
function formatFecha(fechaStr) {
  if (!fechaStr) return '—'
  try {
    const d = new Date(fechaStr)
    return d.toLocaleString('es-EC', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  } catch { return fechaStr }
}

const ACCION_STYLE = {
  CREAR_ADMINISTRADOR:           'text-brand-700  bg-brand-50  border-brand-200',
  CREAR_USUARIO:                 'text-brand-700  bg-brand-50  border-brand-200',
  CAMBIAR_ROL:                   'text-blue-700   bg-blue-50   border-blue-200',
  EDITAR_USUARIO:                'text-indigo-700 bg-indigo-50 border-indigo-200',
  RESETEAR_CONTRASENA:           'text-amber-700  bg-amber-50  border-amber-200',
  ELIMINAR_USUARIO:              'text-red-700    bg-red-50    border-red-200',
  GENERAR_CODIGO:                'text-purple-700 bg-purple-50 border-purple-200',
  RECHAZAR_SOLICITUD:            'text-red-700    bg-red-50    border-red-200',
  APROBAR_RECUPERACION_CONTRASENA: 'text-teal-700 bg-teal-50   border-teal-200',
  CAMBIO_CONTRASENA_TEMPORAL:    'text-slate-700  bg-slate-50  border-slate-200',
}

const ROL_STYLE = {
  SUPER_ADMIN: 'text-brand-700 bg-brand-50 border-brand-200',
  ADMIN:       'text-blue-700  bg-blue-50  border-blue-200',
  USER:        'text-ink-secondary bg-surface-100 border-surface-200',
}

function descripcionHistorial(e) {
  const admin   = e.adminNombre || '—'
  const usuario = e.usuarioAfectadoNombre
  switch (e.accion) {
    case 'CREAR_ADMINISTRADOR':
      return usuario
        ? <><span className="font-medium">{admin}</span> registró a <strong>{usuario}</strong> como nuevo administrador</>
        : <><span className="font-medium">{admin}</span> registró un nuevo administrador</>
    case 'CREAR_USUARIO':
      return usuario
        ? <><span className="font-medium">{admin}</span> creó la cuenta de usuario para <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> creó un nuevo usuario</>
    case 'CAMBIAR_ROL':
      return usuario
        ? <><span className="font-medium">{admin}</span> cambió el rol de <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> realizó un cambio de rol</>
    case 'EDITAR_USUARIO':
      return usuario
        ? <><span className="font-medium">{admin}</span> actualizó los datos de <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> editó un usuario</>
    case 'RESETEAR_CONTRASENA':
      return usuario
        ? <><span className="font-medium">{admin}</span> restableció la contraseña de <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> restableció una contraseña</>
    case 'ELIMINAR_USUARIO':
      return usuario
        ? <><span className="font-medium">{admin}</span> eliminó al usuario <strong>{usuario}</strong> del sistema</>
        : <><span className="font-medium">{admin}</span> eliminó un usuario</>
    case 'GENERAR_CODIGO':
      return usuario
        ? <><span className="font-medium">{admin}</span> generó un código de autorización para <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> generó un código de autorización</>
    case 'RECHAZAR_SOLICITUD':
      return usuario
        ? <><span className="font-medium">{admin}</span> rechazó la solicitud de <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> rechazó una solicitud</>
    case 'APROBAR_RECUPERACION_CONTRASENA':
      return usuario
        ? <><span className="font-medium">{admin}</span> aprobó la recuperación de contraseña de <strong>{usuario}</strong></>
        : <><span className="font-medium">{admin}</span> aprobó una recuperación de contraseña</>
    case 'CAMBIO_CONTRASENA_TEMPORAL':
      return usuario
        ? <><strong>{usuario}</strong> actualizó su contraseña al primer acceso</>
        : <><span className="font-medium">{admin}</span> actualizó su contraseña</>
    default:
      return usuario
        ? <><span className="font-medium">{admin}</span> realizó una acción sobre <strong>{usuario}</strong></>
        : <span className="font-medium">{admin}</span>
  }
}

export default function HistorialPage() {
  const [log,        setLog]        = useState([])
  const [filtro,     setFiltro]     = useState('TODAS')
  const [query,      setQuery]      = useState('')
  const [loading,    setLoading]    = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [expandido,  setExpandido]  = useState(null)

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try { setLog(await dashboardService.getLog()) }
    catch { toast.error('Error al cargar historial') }
    finally { setLoading(false); setRefreshing(false) }
  }, [])

  useEffect(() => { cargar(true) }, [cargar])

  const filtradas = log.filter(e => {
    if (filtro !== 'TODAS' && e.accion !== filtro) return false
    if (!query) return true
    const q = query.toLowerCase()
    return (
      e.adminNombre?.toLowerCase().includes(q) ||
      e.usuarioAfectadoNombre?.toLowerCase().includes(q) ||
      e.detalle?.toLowerCase().includes(q) ||
      e.adminZona?.toLowerCase().includes(q)
    )
  })

  const exportarCSV = () => {
    const headers = ['ID', 'Acción', 'Admin', 'Rol Admin', 'Zona Admin', 'Usuario Afectado', 'Detalle', 'Fecha']
    const filas = filtradas.map(e => [
      e.id,
      e.accion,
      `"${(e.adminNombre          || '').replace(/"/g, '""')}"`,
      e.adminRol || '',
      `"${(e.adminZona            || '').replace(/"/g, '""')}"`,
      `"${(e.usuarioAfectadoNombre|| '').replace(/"/g, '""')}"`,
      `"${(e.detalle              || '').replace(/"/g, '""')}"`,
      e.fecha || '',
    ])
    const csv = [headers, ...filas].map(r => r.join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `historial_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Buscador */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            className="input pl-9 py-1.5 text-xs w-56"
            placeholder="Buscar admin, usuario, detalle…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        {/* Filtro de acciones */}
        <div className="flex items-center gap-1 bg-surface-100 border border-surface-200 rounded-xl p-1 flex-wrap">
          {ACCIONES.map(a => (
            <button key={a}
                    onClick={() => setFiltro(a)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap
                      ${filtro === a
                        ? 'bg-white text-ink-primary shadow-sm border border-surface-200'
                        : 'text-ink-secondary hover:text-ink-primary'}`}>
              {a === 'TODAS' ? 'Todas' : (ACCION_LABEL[a] || a)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button onClick={exportarCSV} disabled={filtradas.length === 0} className="btn-secondary text-xs py-1.5">
            <Download size={13} />
            CSV
          </button>
          <button onClick={() => cargar(false)} disabled={refreshing} className="btn-secondary text-xs py-1.5">
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Contador */}
      {!loading && (
        <p className="text-xs text-ink-muted">
          {filtradas.length} entrada{filtradas.length !== 1 ? 's' : ''}
          {filtro !== 'TODAS' && ` · ${ACCION_LABEL[filtro] || filtro}`}
          {query && ` · "${query}"`}
        </p>
      )}

      {/* Tarjetas */}
      {loading ? <PageLoader /> : (
        <div className="space-y-2">
          {filtradas.length === 0 ? (
            <div className="text-center py-16 bg-white border border-surface-200 rounded-xl">
              <div className="w-14 h-14 bg-surface-100 border border-surface-200 rounded-full
                              flex items-center justify-center mx-auto mb-3">
                <History size={22} className="text-ink-muted" />
              </div>
              <p className="font-medium text-ink-secondary">Sin entradas en el historial</p>
              {(filtro !== 'TODAS' || query) && (
                <p className="text-xs text-ink-muted mt-1">Intenta con otro filtro o término</p>
              )}
            </div>
          ) : (
            filtradas.map((e, i) => {
              const abierto = expandido === (e.id ?? i)
              const icono   = ACCION_ICONO[e.accion] || '📋'
              const label   = ACCION_LABEL[e.accion] || e.accion
              return (
                <div key={e.id ?? i}
                     className="bg-white border border-surface-200 rounded-xl shadow-sm hover:shadow-md transition-all overflow-hidden">
                  {/* Fila principal */}
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3.5 text-left"
                    onClick={() => setExpandido(abierto ? null : (e.id ?? i))}
                  >
                    {/* Ícono acción */}
                    <span className="text-xl shrink-0 w-8 text-center">{icono}</span>

                    {/* Descripción amigable */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border
                                         ${ACCION_STYLE[e.accion] || 'text-ink-primary bg-surface-100 border-surface-200'}`}>
                          {label}
                        </span>
                        {e.adminRol && (
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border
                            ${ROL_STYLE[e.adminRol] || ROL_STYLE.USER}`}>
                            {e.adminRol === 'SUPER_ADMIN' ? 'Super Admin' : e.adminRol === 'ADMIN' ? 'Administrador' : 'Usuario'}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-ink-primary mt-0.5">
                        {descripcionHistorial(e)}
                      </p>
                      {e.adminZona && (
                        <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                          📍 {e.adminZona}
                        </p>
                      )}
                    </div>

                    {/* Fecha + flecha */}
                    <div className="shrink-0 text-right">
                      <div className="flex items-center gap-1 text-xs text-ink-secondary mb-1">
                        <Clock size={11} />
                        {formatFecha(e.fecha)}
                      </div>
                      <div className="text-ink-muted ml-auto">
                        {abierto ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </div>
                    </div>
                  </button>

                  {/* Detalle expandido */}
                  {abierto && e.detalle && (
                    <div className="border-t border-surface-100 px-4 py-3 bg-surface-50 text-sm text-ink-secondary">
                      <span className="font-medium text-ink-primary">📝 Detalle: </span>
                      {e.detalle}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

function Field({ label, value }) {
  if (!value) return null
  return (
    <div>
      <span className="text-ink-muted font-medium">{label}: </span>
      <span className="text-ink-secondary">{value}</span>
    </div>
  )
}
