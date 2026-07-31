import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { PageLoader } from '../components/ui/Loader'
import { adminService } from '../services/adminService'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

export default function MisEventosAdminPage() {
  const { user } = useAuth()
  const [eventos, setEventos]       = useState([])
  const [loading, setLoading]       = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId]         = useState(null)

  const cargar = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const data = await adminService.eventosPendientes(user.id)
      setEventos(data)
    } catch {
      toast.error('Error al cargar eventos')
    } finally { setLoading(false); setRefreshing(false) }
  }, [user?.id])

  useEffect(() => { cargar(true) }, [cargar])

  const aprobar = async (id) => {
    setBusyId(id)
    try {
      await adminService.aprobarEvento(id, user.id)
      toast.success('Evento aprobado y publicado en el mapa')
      cargar()
    } catch (e) {
      toast.error(e.response?.data || 'Error al aprobar')
    } finally { setBusyId(null) }
  }

  const rechazar = async (id) => {
    setBusyId(id)
    try {
      await adminService.rechazarEvento(id, user.id)
      toast.success('Evento rechazado')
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
            <AlertTriangle size={22} className="text-brand-600" /> Eventos por confirmar
          </h1>
          <p className="text-sm text-ink-secondary">Reportes ciudadanos de tu comunidad esperando revisión</p>
        </div>
        <button onClick={() => cargar()} disabled={refreshing}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-surface-200
                     text-ink-secondary hover:bg-surface-100 transition-colors">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {eventos.length === 0 && (
        <div className="text-center py-16 text-ink-muted text-sm">No hay eventos pendientes en tu zona.</div>
      )}

      <div className="space-y-3">
        {eventos.map(ev => (
          <div key={ev.id} className="bg-white border border-surface-200 rounded-xl p-4 shadow-sm space-y-3">
            <div>
              <p className="text-sm font-semibold text-ink-primary">{ev.categoria}</p>
              <p className="text-sm text-ink-secondary mt-1">{ev.descripcionOriginal}</p>
              {ev.direccion && <p className="text-xs text-ink-muted mt-1">{ev.direccion}</p>}
            </div>
            <div className="flex gap-2 pt-1 border-t border-surface-100">
              <button onClick={() => aprobar(ev.id)} disabled={busyId === ev.id}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                           bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition-colors">
                <CheckCircle size={14} /> Aprobar y publicar
              </button>
              <button onClick={() => rechazar(ev.id)} disabled={busyId === ev.id}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg
                           bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors">
                <XCircle size={14} /> Rechazar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
