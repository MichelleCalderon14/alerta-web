import { useState, useEffect, useCallback } from 'react'
import { Users, Map, Bell, FileText, Activity, AlertTriangle, ArrowRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import StatCard from '../components/ui/StatCard'
import { SkeletonRow } from '../components/ui/Loader'
import Badge from '../components/ui/Badge'
import { dashboardService } from '../services/dashboardService'
import { useSos } from '../context/SosContext'
import toast from 'react-hot-toast'

export default function DashboardPage() {
  const [stats,      setStats]      = useState(null)
  const [alertas,    setAlertas]    = useState([])
  const [solicitudes,setSolicitudes]= useState([])
  const [loading,    setLoading]    = useState(true)

  const { alertasActivas, wsConectado } = useSos()
  const alertasRT = alertasActivas.filter(a => a.estado === 'ACTIVA').slice(0, 5)

  const cargar = useCallback(async () => {
    setLoading(true)
    try {
      const [s, a, sol] = await Promise.all([
        dashboardService.getStats(),
        dashboardService.getAlertas(),
        dashboardService.getSolicitudes('activas'),
      ])
      setStats(s)
      setAlertas(a.slice(0, 10))
      setSolicitudes(sol.slice(0, 8))
    } catch {
      toast.error('Error al cargar datos del dashboard')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  useEffect(() => {
    const id = setInterval(cargar, 60_000)
    return () => clearInterval(id)
  }, [cargar])

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Alerta banner en tiempo real */}
      {alertasRT.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 animate-slide-up">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={16} className="text-red-600" />
            <p className="text-sm font-semibold text-red-700">
              🚨 {alertasRT.length} alerta{alertasRT.length > 1 ? 's' : ''} SOS activa{alertasRT.length > 1 ? 's' : ''} — en tiempo real
            </p>
            <Link to="/mapa" className="ml-auto text-xs text-red-700 font-medium hover:underline flex items-center gap-1">
              Ver en mapa <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-2">
            {alertasRT.map((a, i) => (
              <div key={i} className="flex items-center gap-2.5 text-xs">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                <strong className="text-red-800">{a.usuario}</strong>
                <span className="text-red-600">· {a.zona}</span>
                {a.latitud && (
                  <span className="text-red-400 ml-auto">
                    📍 {Number(a.latitud).toFixed(4)}, {Number(a.longitud).toFixed(4)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard loading={loading} icon={Users}    label="Usuarios totales"       value={stats?.totalUsuarios}         color="blue"   />
        <StatCard loading={loading} icon={Map}      label="Zonas activas"           value={stats?.totalZonas}            color="purple" />
        <StatCard loading={loading} icon={Bell}     label="Alertas SOS históricas"  value={stats?.totalAlertas}          color="red"    />
        <StatCard loading={loading} icon={FileText} label="Solicitudes pendientes"  value={stats?.solicitudesPendientes} color="orange" />
        <StatCard loading={loading} icon={Activity} label="Acciones hoy"            value={stats?.accionesHoy}           color="green"  />
      </div>

      {/* Estado WebSocket */}
      <div className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-medium w-fit
        ${wsConectado
          ? 'bg-brand-50 border-brand-200 text-brand-700'
          : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
        <span className={`w-2 h-2 rounded-full ${wsConectado ? 'bg-brand-500 animate-pulse' : 'bg-amber-500'}`} />
        {wsConectado
          ? 'Tiempo real activo — alertas SOS llegan automáticamente'
          : 'WebSocket desconectado — las alertas no llegarán en tiempo real'}
      </div>

      {/* Solicitudes activas + Alertas recientes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Solicitudes activas */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-ink-primary flex items-center gap-2 text-sm">
              <div className="w-6 h-6 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-center">
                <FileText size={13} className="text-amber-600" />
              </div>
              Solicitudes activas
            </h2>
            <Link to="/solicitudes" className="text-xs text-brand-600 hover:text-brand-700 flex items-center gap-1 font-medium">
              Ver todas <ArrowRight size={12} />
            </Link>
          </div>

          {loading ? Array(4).fill(0).map((_, i) => <SkeletonRow key={i} />) :
           solicitudes.length === 0 ? (
            <div className="text-center py-8 text-ink-muted text-sm">
              <div className="w-10 h-10 bg-brand-50 border border-brand-200 rounded-full flex items-center justify-center mx-auto mb-2">
                <FileText size={16} className="text-brand-400" />
              </div>
              Sin solicitudes pendientes
            </div>
          ) : solicitudes.map(s => (
            <div key={s.id} className="flex items-center gap-3 py-2.5 border-b border-surface-100 last:border-0">
              <div className="w-8 h-8 rounded-full bg-surface-100 border border-surface-200 flex items-center justify-center text-xs font-bold text-ink-secondary shrink-0">
                {s.solicitanteNombre?.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink-primary truncate">{s.solicitanteNombre}</p>
                <p className="text-xs text-ink-secondary">
                  Solicita <strong>{s.accion}</strong> · {s.usuarioObjetivoNombre}
                </p>
              </div>
              <Badge value={s.estado} />
            </div>
          ))}
        </div>

        {/* Alertas recientes */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-ink-primary flex items-center gap-2 text-sm">
              <div className="w-6 h-6 bg-red-50 border border-red-200 rounded-lg flex items-center justify-center">
                <AlertTriangle size={13} className="text-red-600" />
              </div>
              Alertas SOS recientes
            </h2>
            <Link to="/mapa" className="text-xs text-brand-600 hover:text-brand-700 flex items-center gap-1 font-medium">
              Ver mapa <ArrowRight size={12} />
            </Link>
          </div>

          {loading ? Array(4).fill(0).map((_, i) => <SkeletonRow key={i} />) :
           alertas.length === 0 ? (
            <div className="text-center py-8 text-ink-muted text-sm">
              <div className="w-10 h-10 bg-brand-50 border border-brand-200 rounded-full flex items-center justify-center mx-auto mb-2">
                <Bell size={16} className="text-brand-400" />
              </div>
              Sin alertas registradas
            </div>
          ) : alertas.map(a => (
            <div key={a.id} className="flex items-center gap-3 py-2.5 border-b border-surface-100 last:border-0">
              <div className="w-8 h-8 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <Bell size={14} className="text-red-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink-primary truncate">{a.usuario}</p>
                <p className="text-xs text-ink-secondary flex items-center gap-1">
                  <Clock size={10} /> {a.zona} · {a.fecha}
                </p>
              </div>
              <span className="badge bg-red-50 border border-red-200 text-red-700">SOS</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
