import { useState, useEffect, useRef } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import { geozonaService } from '../../services/geozonaService'
import {
  LayoutDashboard, Map, Users, FileText, History,
  Shield, KeyRound, ChevronLeft, ChevronRight, LogOut, AlertTriangle, Hexagon
} from 'lucide-react'

const NAV_SUPER_ADMIN = [
  { to: '/',              icon: LayoutDashboard, label: 'Dashboard'         },
  { to: '/mapa',          icon: Map,             label: 'Mapa en vivo'      },
  { to: '/zonas',         icon: Users,           label: 'Zonas'             },
  { to: '/solicitudes',   icon: FileText,        label: 'Solicitudes'       },
  { to: '/eventos',       icon: AlertTriangle,   label: 'Eventos'           },
  { to: '/geozonas-aprobar', icon: Hexagon,      label: 'Aprobar Geozonas'  },
  { to: '/historial',     icon: History,         label: 'Historial'         },
  { to: '/seguridad',     icon: KeyRound,        label: 'Seguridad'         },
]

// Panel limitado para ADMIN de zona: solo lo suyo, nada de gestión de usuarios/seguridad
const NAV_ADMIN = [
  { to: '/mis-solicitudes', icon: FileText,      label: 'Mis Solicitudes'   },
  { to: '/mis-eventos',     icon: AlertTriangle,  label: 'Eventos'           },
  { to: '/geozonas',        icon: Hexagon,        label: 'Geozonas'          },
]

export default function Sidebar({ collapsed, onToggle }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const esSuperAdmin = user?.rol === 'SUPER_ADMIN'
  const NAV = esSuperAdmin ? NAV_SUPER_ADMIN : NAV_ADMIN
  const [pendientesSeguridad, setPendientesSeguridad] = useState(0)
  const [pendientesSolicitudes, setPendientesSolicitudes] = useState(0)
  const [pendientesGeozonas, setPendientesGeozonas] = useState(0)
  const prevPendientesRef = useRef(0)

  // Solicitar permiso de notificaciones una sola vez al montar
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }, [])

  // Polling de solicitudes escaladas (Seguridad) cada 60 s — solo SUPER_ADMIN
  useEffect(() => {
    if (!user?.id || !esSuperAdmin) return
    const cargar = () =>
      dashboardService.getSolicitudesEscaladas(user.id)
        .then(data => {
          const nuevo = data.length
          if (Notification.permission === 'granted' && nuevo > prevPendientesRef.current) {
            new Notification('🔐 Alerta Cuenca', {
              body: `${nuevo} solicitud(es) de seguridad pendiente(s)`,
              icon: '/favicon.ico'
            })
          }
          prevPendientesRef.current = nuevo
          setPendientesSeguridad(nuevo)
        })
        .catch(() => {})
    cargar()
    const id = setInterval(cargar, 60_000)
    return () => clearInterval(id)
  }, [user?.id, esSuperAdmin])

  // Poll cada 3s — solo SUPER_ADMIN, lee usuario desde localStorage para evitar timing issues
  useEffect(() => {
    if (!esSuperAdmin) return
    const fetchCount = () => {
      try {
        const stored = JSON.parse(localStorage.getItem('alerta_user') || 'null')
        if (!stored?.id) return
        dashboardService.getSolicitudes('activas')
          .then(data => {
            const n = data.filter(s => s.estado === 'PENDIENTE' || s.estado === 'ESCALADA').length
            setPendientesSolicitudes(n)
          })
          .catch(() => {})
      } catch {}
    }
    fetchCount()
    const id = setInterval(fetchCount, 3_000)
    return () => clearInterval(id)
  }, [])

  // SolicitudesPage avisa inmediatamente al aprobar/rechazar (sin esperar el poll)
  useEffect(() => {
    const handler = (e) => setPendientesSolicitudes(e.detail.count)
    window.addEventListener('solicitudes-badge-update', handler)
    return () => window.removeEventListener('solicitudes-badge-update', handler)
  }, [])

  // Poll de geozonas pendientes cada 15s — solo SUPER_ADMIN
  useEffect(() => {
    if (!user?.id || !esSuperAdmin) return
    const cargar = () =>
      geozonaService.pendientes(user.id)
        .then(data => setPendientesGeozonas(data.length))
        .catch(() => {})
    cargar()
    const id = setInterval(cargar, 15_000)
    return () => clearInterval(id)
  }, [user?.id, esSuperAdmin])

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <aside className={`
      flex flex-col bg-white border-r border-surface-200
      transition-all duration-300 ease-in-out shrink-0 shadow-sm
      ${collapsed ? 'w-16' : 'w-60'}
    `}>
      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-surface-200
                       ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-9 h-9 bg-brand-600 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
          <Shield size={18} className="text-white" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-sm font-bold text-ink-primary leading-tight">Alerta Cuenca</p>
            <p className="text-xs text-brand-600 font-medium">Panel de Control</p>
          </div>
        )}
      </div>

      {/* Navegación */}
      <nav className="flex-1 py-4 space-y-0.5 px-2 overflow-y-auto">
        {NAV.map(({ to, icon: Icon, label }) => {
          const badgeCount =
            to === '/seguridad'         ? pendientesSeguridad :
            to === '/solicitudes'       ? pendientesSolicitudes :
            to === '/geozonas-aprobar'  ? pendientesGeozonas : 0
          const tieneBadge = badgeCount > 0
          return (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `
                flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                transition-all duration-150 group relative
                ${isActive
                  ? 'bg-brand-50 text-brand-700 border border-brand-200'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-100'}
                ${collapsed ? 'justify-center' : ''}
              `}
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed && <span className="flex-1">{label}</span>}
              {!collapsed && tieneBadge && (
                <span className="bg-red-500 text-white text-[10px] font-bold
                                 px-1.5 py-0.5 rounded-full min-w-[18px] text-center animate-pulse">
                  {badgeCount}
                </span>
              )}
              {collapsed && tieneBadge && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full" />
              )}
              {collapsed && (
                <div className="absolute left-14 bg-surface-800 text-white text-xs px-2.5 py-1.5 rounded-lg
                                whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50
                                border border-surface-700 pointer-events-none shadow-lg">
                  {label}
                </div>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Usuario + Logout */}
      <div className="border-t border-surface-200 p-3 space-y-1.5">
        {!collapsed && (
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-brand-50 border border-brand-100">
            <div className="w-8 h-8 bg-brand-600 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
              {user?.nombre?.charAt(0).toUpperCase() || 'S'}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-ink-primary truncate">{user?.nombre}</p>
              <div className="flex items-center gap-1">
                <Shield size={10} className="text-brand-600" />
                <p className="text-xs text-brand-700 font-medium">{user?.rol}</p>
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm
                      text-ink-secondary hover:text-red-600 hover:bg-red-50
                      transition-all duration-150 ${collapsed ? 'justify-center' : ''}`}
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && <span>Cerrar sesión</span>}
        </button>
        <button
          onClick={onToggle}
          className="w-full flex items-center justify-center py-1.5 text-ink-muted
                     hover:text-ink-secondary transition-colors"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  )
}
