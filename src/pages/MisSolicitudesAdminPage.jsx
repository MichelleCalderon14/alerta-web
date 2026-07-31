import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, FileText, ArrowUpCircle, XCircle } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import Badge from '../components/ui/Badge'
import { adminService } from '../services/adminService'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

const MOTIVOS_RECHAZO = [
  'Información insuficiente',
  'Usuario no verificado en el sistema',
  'Solicitud sospechosa o duplicada',
  'Acción no autorizada por políticas internas',
]

export default function MisSolicitudesAdminPage() {
  const { user } = useAuth()
  const [solicitudes, setSolicitudes] = useState([])
  const [loading, setLoading]         = useState(true)
  const [refreshing, setRefreshing]   = useState(false)
  const [busyId, setBusyId]           = useState(null)
  const [motivoAbierto, setMotivoAbierto] = useState(null)
  const [motivo, setMotivo]           = useState('')

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const data = await adminService.misSolicitudes(user.id)
      setSolicitudes(data)
    } catch {
      toast.error('Error al cargar tus solicitudes')
    } finally { setLoading(false); setRefreshing(false) }
  }, [user?.id])

  useEffect(() => { cargar(true) }, [cargar])

  const escalar = async (id) => {
    setBusyId(id)
    try {
      await adminService.escalarSolicitud(id, user.id)
      toast.success('Solicitud escalada al Super Admin')
      cargar()
    } catch (e) {
      toast.error(e.response?.data || 'Error al escalar')
    } finally { setBusyId(null) }
  }

  const rechazar = async (id) => {
    if (!motivo.trim()) { toast.error('Selecciona o escribe un motivo'); return }
    setBusyId(id)
    try {
      await adminService.rechazarSolicitud(id, user.id, motivo)
      toast.success('Solicitud rechazada')
      setMotivoAbierto(null)
      setMotivo('')
      cargar()
    } catch (e) {
      toast.error(e.response?.data || 'Error al rechazar')
    } finally { setBusyId(null) }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-primary flex items-center gap-2">
            <FileText size={22} className="text-brand-600" /> Mis Solicitudes
          </h1>
          <p className="text-sm text-ink-secondary">Solicitudes de tu comunidad pendientes de revisión</p>
        </div>
        <button onClick={() => cargar()} disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-surface-200
                     text-ink-secondary hover:bg-surface-100 transition-colors">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {solicitudes.length === 0 && (
        <div className="text-center py-16 text-ink-muted text-sm">No tienes solicitudes pendientes.</div>
      )}

      <div className="space-y-3">
        {solicitudes.map(s => (
          <div key={s.id} className="bg-white border border-surface-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink-primary">{s.accion}</p>
                <p className="text-xs text-ink-secondary mt-0.5">{s.usuarioObjetivoNombre || s.motivo}</p>
                <p className="text-xs text-ink-muted mt-1">{s.fechaSolicitud}</p>
              </div>
              <Badge value={s.estado} />
            </div>

            {s.estado === 'PENDIENTE' && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-surface-100">
                <button onClick={() => escalar(s.id)} disabled={busyId === s.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                             bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition-colors">
                  <ArrowUpCircle size={14} /> Escalar al Super Admin
                </button>
                <button onClick={() => setMotivoAbierto(motivoAbierto === s.id ? null : s.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                             bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors">
                  <XCircle size={14} /> Rechazar
                </button>
              </div>
            )}

            {motivoAbierto === s.id && (
              <div className="pt-2 space-y-2">
                <select value={motivo} onChange={e => setMotivo(e.target.value)}
                  className="w-full text-sm border border-surface-200 rounded-lg px-3 py-2">
                  <option value="">Selecciona un motivo…</option>
                  {MOTIVOS_RECHAZO.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <button onClick={() => rechazar(s.id)} disabled={busyId === s.id}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors">
                  Confirmar rechazo
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
