import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, KeyRound, UserPlus, Phone, CheckCircle, XCircle, Clock, Shield, User, Mail, MapPin } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { dashboardService } from '../services/dashboardService'
import toast from 'react-hot-toast'

const TIPO_CONFIG = {
  RECUPERAR_CONTRASENA: { label: 'Recuperar contraseña',      icon: KeyRound, color: 'amber' },
  CREAR_USUARIO:        { label: 'Crear usuario',              icon: UserPlus, color: 'blue'  },
  CAMBIAR_TELEFONO:     { label: 'Cambio de número de teléfono', icon: Phone,  color: 'teal'  },
}

const ESTADO_CONFIG = {
  PENDIENTE:  { label: 'Pendiente',  className: 'bg-amber-50 border-amber-200 text-amber-700' },
  ESCALADA:   { label: 'Escalada',   className: 'bg-blue-50  border-blue-200  text-blue-700'  },
  COMPLETADA: { label: 'Completada', className: 'bg-brand-50 border-brand-200 text-brand-700' },
  RECHAZADA:  { label: 'Rechazada',  className: 'bg-red-50   border-red-200   text-red-700'   },
  EXPIRADA:   { label: 'Expirada',   className: 'bg-surface-100 border-surface-200 text-ink-muted' },
}

// Motivos predefinidos de rechazo
const MOTIVOS_RECHAZO = [
  'Información inválida',
  'Datos inconsistentes',
  'Solicitud sospechosa',
  'Correo no permitido',
  'Documentación incompleta',
  'Otro motivo',
]

export default function SeguridadPage() {
  const { user } = useAuth()
  const [solicitudes, setSolicitudes] = useState([])
  const [loading, setLoading]         = useState(true)
  const [refreshing, setRefreshing]   = useState(false)
  const [procesando, setProcesando]   = useState(null)    // id de solicitud en proceso
  const [modalRechazar, setModalRechazar] = useState(null) // null | solicitud a rechazar

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const data = await dashboardService.getSolicitudesEscaladas(user.id)
      setSolicitudes(data)
    } catch {
      toast.error('Error al cargar solicitudes de seguridad')
    } finally { setLoading(false); setRefreshing(false) }
  }, [user?.id])

  useEffect(() => { cargar(true) }, [cargar])
  useEffect(() => {
    const id = setInterval(() => cargar(false), 30_000)
    return () => clearInterval(id)
  }, [cargar])

  const handleAprobar = async (solicitud) => {
    setProcesando(solicitud.id)
    try {
      if (solicitud.accion === 'RECUPERAR_CONTRASENA') {
        await dashboardService.aprobarRecuperacion(solicitud.id, user.id)
        toast.success(`Nueva contraseña generada y enviada a ${solicitud.solicitanteCorreo}`)
      } else if (solicitud.accion === 'CREAR_USUARIO') {
        const res = await dashboardService.aprobarCrearUsuario(solicitud.id, user.id)
        toast.success(res.mensaje || 'Usuario creado y credenciales enviadas por correo')
      } else if (solicitud.accion === 'CAMBIAR_TELEFONO') {
        const res = await dashboardService.aprobarCambioTelefono(solicitud.id, user.id)
        toast.success(res.mensaje || 'Número de teléfono actualizado. Confirmación enviada al usuario.')
      }
      cargar(false)
    } catch (err) {
      const msg = err.response?.data || 'Error al procesar la solicitud'
      toast.error(typeof msg === 'string' ? msg : 'Error al procesar')
    } finally {
      setProcesando(null)
    }
  }

  // Abre el modal de rechazo — la confirmación real ocurre en confirmarRechazo()
  const handleRechazar = (solicitud) => {
    setModalRechazar(solicitud)
  }

  // Ejecuta el rechazo con el motivo elegido y notifica al usuario afectado
  const confirmarRechazo = async (motivo) => {
    const solicitud = modalRechazar
    setModalRechazar(null)
    setProcesando(solicitud.id)
    try {
      await dashboardService.rechazarSolicitudAdmin(solicitud.id, user.id, motivo)
      toast.success(`Solicitud rechazada. ${solicitud.usuarioObjetivoNombre} ha sido notificado por correo.`)
      cargar(false)
    } catch {
      toast.error('Error al rechazar la solicitud')
    } finally {
      setProcesando(null)
    }
  }

  const pendientes = solicitudes.filter(s => ['PENDIENTE', 'ESCALADA'].includes(s.estado))
  const historial  = solicitudes.filter(s => !['PENDIENTE', 'ESCALADA'].includes(s.estado))

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Cabecera */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold text-ink-primary flex items-center gap-2">
            <Shield size={20} className="text-brand-600" />
            Seguridad y Accesos
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Recuperación de contraseñas y altas de nuevos usuarios
          </p>
        </div>

        <button onClick={() => cargar(false)} disabled={refreshing} className="btn-secondary text-xs py-1.5">
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card text-center py-4">
          <p className="text-2xl font-bold text-amber-600">{pendientes.length}</p>
          <p className="text-xs text-ink-secondary mt-1">Requieren acción</p>
        </div>
        <div className="card text-center py-4">
          <p className="text-2xl font-bold text-brand-600">{historial.filter(s => s.estado === 'COMPLETADA').length}</p>
          <p className="text-xs text-ink-secondary mt-1">Completadas</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Solicitudes pendientes */}
          {pendientes.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">
                  Requieren aprobación ({pendientes.length})
                </p>
              </div>
              <div className="space-y-3">
                {pendientes.map(s => (
                  <SolicitudCard
                    key={s.id}
                    solicitud={s}
                    cargando={procesando === s.id}
                    onAprobar={() => handleAprobar(s)}
                    onRechazar={() => handleRechazar(s)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Historial */}
          {historial.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-surface-400" />
                <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                  Historial reciente ({historial.length})
                </p>
              </div>
              <div className="space-y-2">
                {historial.map(s => (
                  <SolicitudCard key={s.id} solicitud={s} historial />
                ))}
              </div>
            </section>
          )}

          {solicitudes.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-brand-50 border border-brand-200 rounded-full
                              flex items-center justify-center mx-auto mb-4">
                <Shield size={24} className="text-brand-400" />
              </div>
              <p className="font-medium text-ink-secondary">Sin solicitudes pendientes</p>
              <p className="text-xs text-ink-muted mt-1">
                Aparecerán aquí cuando un administrador escale una solicitud
              </p>
            </div>
          )}
        </>
      )}

      {/* Modal de rechazo con motivos predefinidos */}
      {modalRechazar && (
        <ModalRechazo
          solicitud={modalRechazar}
          onConfirmar={confirmarRechazo}
          onCancelar={() => setModalRechazar(null)}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal: Elegir motivo de rechazo antes de confirmar
// El correo se enviará al USUARIO AFECTADO (usuarioObjetivoNombre), no al solicitante.
// ─────────────────────────────────────────────────────────────────────────────
function ModalRechazo({ solicitud, onConfirmar, onCancelar }) {
  const [motivo,       setMotivo]       = useState('')
  const [personalizado, setPersonalizado] = useState('')
  const esOtro            = motivo === 'Otro motivo'
  const puedeConfirmar    = esOtro ? personalizado.trim().length > 0 : motivo !== ''

  const handleConfirmar = () => {
    const motivoFinal = esOtro ? personalizado.trim() : motivo
    onConfirmar(motivoFinal)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancelar} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 max-h-[90vh] overflow-y-auto">

        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-red-50 border border-red-200 rounded-lg flex items-center justify-center">
              <XCircle size={15} className="text-red-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink-primary">Rechazar solicitud</h3>
              <p className="text-xs text-ink-muted">
                Afectado: <strong>{solicitud.usuarioObjetivoNombre}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onCancelar}
            className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center"
          >
            <XCircle size={14} className="text-ink-muted" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          {/* Motivos */}
          <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">
            Selecciona el motivo del rechazo
          </p>

          <div className="space-y-1.5">
            {MOTIVOS_RECHAZO.map(m => (
              <label
                key={m}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer
                            transition-all select-none ${
                  motivo === m
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : 'bg-surface-50 border-surface-200 text-ink-secondary hover:border-surface-300 hover:bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="motivo-rechazo"
                  value={m}
                  checked={motivo === m}
                  onChange={() => { setMotivo(m); if (m !== 'Otro motivo') setPersonalizado('') }}
                  className="accent-red-600 shrink-0"
                />
                <span className="text-xs font-medium">{m}</span>
              </label>
            ))}
          </div>

          {/* Cuadro de texto libre — aparece solo al seleccionar "Otro motivo" */}
          {esOtro && (
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Describe el motivo *
              </label>
              <textarea
                className="input resize-none text-sm"
                rows={3}
                placeholder="Escribe aquí el motivo del rechazo…"
                value={personalizado}
                onChange={e => setPersonalizado(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {/* Aviso: correo va al usuario afectado */}
          <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
            <Mail size={12} className="shrink-0 mt-0.5" />
            <span>
              El motivo se enviará por correo directamente a{' '}
              <strong>{solicitud.usuarioObjetivoNombre}</strong>, no al administrador solicitante.
            </span>
          </div>
        </div>

        {/* Botones */}
        <div className="flex gap-2 px-5 pb-5">
          <button
            type="button"
            onClick={onCancelar}
            className="btn-secondary flex-1 justify-center py-2 text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={!puedeConfirmar}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold
                       bg-red-600 hover:bg-red-700 text-white transition-colors
                       disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <XCircle size={13} />
            Confirmar rechazo
          </button>
        </div>
      </div>
    </div>
  )
}

function SolicitudCard({ solicitud: s, historial = false, cargando, onAprobar, onRechazar }) {
  const cfg   = TIPO_CONFIG[s.accion]   || { label: s.accion, icon: Shield, color: 'gray' }
  const estado = ESTADO_CONFIG[s.estado] || ESTADO_CONFIG.EXPIRADA
  const Icon  = cfg.icon

  const colorBg = {
    amber: 'bg-amber-50 border-amber-200',
    blue:  'bg-blue-50  border-blue-200',
    teal:  'bg-teal-50  border-teal-200',
    gray:  'bg-surface-50 border-surface-200',
  }

  const colorIcon = {
    amber: 'text-amber-600',
    blue:  'text-blue-600',
    teal:  'text-teal-600',
    gray:  'text-ink-muted',
  }

  return (
    <div className={`card transition-all ${historial ? 'opacity-80' : ''}`}>
      <div className="flex items-start gap-3">
        {/* Ícono */}
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0
                         ${colorBg[cfg.color]}`}>
          <Icon size={18} className={colorIcon[cfg.color]} />
        </div>

        <div className="flex-1 min-w-0">
          {/* Fila superior */}
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-sm font-semibold text-ink-primary">{cfg.label}</p>
              <p className="text-xs text-ink-secondary mt-0.5">
                Solicitado por: <strong>{s.solicitanteNombre}</strong>
                {s.solicitanteZona && ` · ${s.solicitanteZona}`}
              </p>
            </div>
            <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${estado.className}`}>
              {estado.label}
            </span>
          </div>

          {/* Datos del usuario objetivo */}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <User size={12} className="shrink-0 text-ink-muted" />
              <span>
                <strong>{s.usuarioObjetivoNombre}</strong>
                {s.solicitanteApellido && ` ${s.solicitanteApellido}`}
              </span>
            </div>
            {s.solicitanteCorreo && (
              <div className="flex items-center gap-2 text-xs text-ink-secondary">
                <Mail size={12} className="shrink-0 text-ink-muted" />
                <span className="truncate">{s.solicitanteCorreo}</span>
              </div>
            )}
            {s.solicitanteZona && (
              <div className="flex items-center gap-2 text-xs text-ink-secondary">
                <MapPin size={12} className="shrink-0 text-ink-muted" />
                <span>Zona: {s.solicitanteZona}</span>
              </div>
            )}
            {s.fechaSolicitud && (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Clock size={12} className="shrink-0" />
                <span>{s.fechaSolicitud}</span>
              </div>
            )}
          </div>

          {/* Motivo */}
          {s.motivo && (
            <p className="mt-2 text-xs text-ink-secondary bg-surface-50 border border-surface-100 rounded-lg px-3 py-2">
              {s.motivo}
            </p>
          )}

          {/* Detalle cambio de teléfono */}
          {s.accion === 'CAMBIAR_TELEFONO' && s.descripcion && (
            <p className="mt-2 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg px-3 py-2">
              📞 {s.descripcion}
            </p>
          )}

          {/* Datos del nuevo usuario (CREAR_USUARIO) */}
          {s.accion === 'CREAR_USUARIO' && s.datosEdicionParsed && (
            <div className="mt-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs text-ink-secondary grid grid-cols-1 sm:grid-cols-2 gap-1">
              {s.datosEdicionParsed.nombre && (
                <span><strong>Nombres:</strong> {s.datosEdicionParsed.nombre} {s.datosEdicionParsed.apellido}</span>
              )}
              {s.datosEdicionParsed.correo && (
                <span><strong>Correo:</strong> {s.datosEdicionParsed.correo}</span>
              )}
              {s.datosEdicionParsed.telefono && (
                <span><strong>Celular:</strong> {s.datosEdicionParsed.telefono}</span>
              )}
              {s.datosEdicionParsed.provincia && (
                <span><strong>Provincia:</strong> {s.datosEdicionParsed.provincia}</span>
              )}
              {s.datosEdicionParsed.ciudad && (
                <span><strong>Ciudad:</strong> {s.datosEdicionParsed.ciudad}</span>
              )}
              {s.datosEdicionParsed.grupoNombre && (
                <span><strong>Zona:</strong> {s.datosEdicionParsed.grupoNombre}</span>
              )}
            </div>
          )}

          {/* Acciones — solo para solicitudes activas */}
          {!historial && (
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={onAprobar}
                disabled={cargando}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold
                           bg-brand-600 hover:bg-brand-700 text-white transition-colors
                           disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <CheckCircle size={13} />
                {s.accion === 'RECUPERAR_CONTRASENA'
                  ? 'Generar y enviar contraseña'
                  : s.accion === 'CAMBIAR_TELEFONO'
                  ? 'Aprobar cambio de número'
                  : 'Aprobar y crear usuario'}
              </button>
              <button
                onClick={onRechazar}
                disabled={cargando}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium
                           bg-white hover:bg-red-50 border border-surface-200 hover:border-red-200
                           text-ink-secondary hover:text-red-700 transition-all"
              >
                <XCircle size={13} />
                Rechazar
              </button>
              {cargando && (
                <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
