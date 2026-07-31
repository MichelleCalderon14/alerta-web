import { useState } from 'react'
import { CheckCircle, XCircle, ChevronDown, ChevronUp, Mail, MapPin } from 'lucide-react'
import Badge from '../ui/Badge'
import CodigoBox from './CodigoBox'
import { dashboardService } from '../../services/dashboardService'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'

const MOTIVOS_RECHAZO = [
  'Información insuficiente',
  'Usuario no verificado en el sistema',
  'Solicitud sospechosa o duplicada',
  'No corresponde a esta zona',
  'Acción no autorizada por políticas internas',
]

export default function SolicitudCard({ solicitud, onRefresh }) {
  const { user }        = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const isPendiente = solicitud.estado === 'PENDIENTE'
  const isAprobada  = solicitud.estado === 'APROBADA'

  const handleGenerar = async () => {
    setBusy(true)
    try {
      if (solicitud.accion === 'EDITAR') {
        await dashboardService.aprobarEditarDirecto(solicitud.id, user.id)
        toast.success('Cambios aprobados. El usuario recibirá notificación por correo.')
      } else if (solicitud.accion === 'ELIMINAR') {
        await dashboardService.aprobarEliminarDirecto(solicitud.id, user.id)
        toast.success('Usuario eliminado. Se notificó por correo.')
      } else {
        const res = await dashboardService.generarCodigo(solicitud.id, user.id)
        toast.success(`Código generado: ${res.codigo}`)
      }
      onRefresh?.()
    } catch (e) {
      toast.error(e.response?.data || 'Error al aprobar')
    } finally { setBusy(false) }
  }

  const [modalRechazo, setModalRechazo] = useState(false)
  const [motivoCustom, setMotivoCustom] = useState('')
  const [motivoSel,    setMotivoSel]    = useState(MOTIVOS_RECHAZO[0])

  const handleRechazar = () => setModalRechazo(true)

  const confirmarRechazo = async (motivo) => {
    setModalRechazo(false)
    setBusy(true)
    try {
      await dashboardService.rechazar(solicitud.id, user.id, motivo)
      toast.success('Solicitud rechazada. Motivo enviado al usuario.')
      onRefresh?.()
    } catch (e) {
      toast.error(e.response?.data || 'Error al rechazar')
    } finally { setBusy(false) }
  }

  const accionBorder = solicitud.accion === 'ELIMINAR'
    ? 'border-l-red-400' : 'border-l-blue-400'

  return (
    <div className={`card border-l-4 ${accionBorder}`}>
      {/* Cabecera */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <Badge value={solicitud.accion} />
            <Badge value={solicitud.estado} />
          </div>
          <p className="text-sm font-semibold text-ink-primary">
            {solicitud.usuarioObjetivoNombre}
          </p>
          <div className="flex items-center gap-3 mt-1 text-xs text-ink-secondary flex-wrap">
            <span className="flex items-center gap-1">
              <MapPin size={11} /> {solicitud.solicitanteZona}
            </span>
            <span>Solicitante: <strong className="text-ink-primary">{solicitud.solicitanteNombre}</strong></span>
            {solicitud.solicitanteCorreo && (
              <span className="flex items-center gap-1 text-blue-600">
                <Mail size={11} /> {solicitud.solicitanteCorreo}
              </span>
            )}
          </div>
        </div>

        <button onClick={() => setOpen(o => !o)}
                className="p-1.5 rounded-lg hover:bg-surface-100 text-ink-secondary transition-colors shrink-0">
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Código activo */}
      {isAprobada && (
        <CodigoBox codigo={solicitud.codigoPlano} fechaExpiracion={solicitud.fechaExpiracion} />
      )}

      {/* Detalle expandible */}
      {open && (
        <div className="mt-4 space-y-2 text-sm animate-fade-in border-t border-surface-100 pt-4">
          {solicitud.motivo && (
            <p><span className="text-ink-secondary font-medium">Motivo: </span>{solicitud.motivo}</p>
          )}
          {solicitud.descripcion && (
            <p><span className="text-ink-secondary font-medium">Descripción: </span>{solicitud.descripcion}</p>
          )}
          {solicitud.circunstancia && (
            <p><span className="text-ink-secondary font-medium">Circunstancia: </span>{solicitud.circunstancia}</p>
          )}
          <p className="text-xs text-ink-muted">
            Solicitado: {solicitud.fechaSolicitud}
            {solicitud.fechaExpiracion && ` · Expira: ${solicitud.fechaExpiracion}`}
          </p>
        </div>
      )}

      {/* Acciones PENDIENTE */}
      {isPendiente && (
        <div className="flex gap-2 mt-4 pt-3 border-t border-surface-100">
          <button onClick={handleGenerar} disabled={busy} className="btn-success flex-1 justify-center">
            <CheckCircle size={15} />
            {busy ? 'Aprobando…'
              : solicitud.accion === 'EDITAR'   ? 'Aprobar cambios'
              : solicitud.accion === 'ELIMINAR' ? 'Aprobar eliminación'
              : 'Aprobar y generar código'}
          </button>
          <button onClick={handleRechazar} disabled={busy} className="btn-danger flex-1 justify-center">
            <XCircle size={15} />
            Rechazar
          </button>
        </div>
      )}

      {/* Modal motivos de rechazo */}
      {modalRechazo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setModalRechazo(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200 p-5 space-y-4">
            <h3 className="font-semibold text-ink-primary">Motivo de rechazo</h3>
            <p className="text-xs text-ink-secondary">El motivo se enviará directamente al usuario afectado.</p>
            <div className="space-y-2">
              {MOTIVOS_RECHAZO.map(m => (
                <label key={m} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="radio" name="motivo" value={m}
                         checked={motivoSel === m}
                         onChange={() => { setMotivoSel(m); setMotivoCustom('') }} />
                  {m}
                </label>
              ))}
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="radio" name="motivo" value="custom"
                       checked={motivoSel === 'custom'}
                       onChange={() => setMotivoSel('custom')} />
                Otro motivo:
              </label>
              {motivoSel === 'custom' && (
                <textarea
                  className="input resize-none w-full text-sm"
                  rows={2}
                  placeholder="Escribe el motivo..."
                  value={motivoCustom}
                  onChange={e => setMotivoCustom(e.target.value)}
                />
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => setModalRechazo(false)} className="btn-secondary flex-1 justify-center text-sm">
                Cancelar
              </button>
              <button
                onClick={() => {
                  const m = motivoSel === 'custom' ? motivoCustom.trim() : motivoSel
                  if (!m) return toast.error('Selecciona o escribe un motivo')
                  confirmarRechazo(m)
                }}
                className="btn-danger flex-1 justify-center text-sm">
                Confirmar rechazo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
