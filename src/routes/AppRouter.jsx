import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ProtectedLayout    from '../layouts/ProtectedLayout'
import PublicLayout       from '../layouts/PublicLayout'
import LoginPage          from '../pages/LoginPage'
import DashboardPage      from '../pages/DashboardPage'
import ZonasPage          from '../pages/ZonasPage'
import SolicitudesPage    from '../pages/SolicitudesPage'
import HistorialPage      from '../pages/HistorialPage'
import MapaPage           from '../pages/MapaPage'
import SeguridadPage      from '../pages/SeguridadPage'
import CambiarContrasenaPage from '../pages/CambiarContrasenaPage'
import EventosPage        from '../pages/EventosPage'
import MisSolicitudesAdminPage from '../pages/MisSolicitudesAdminPage'
import MisEventosAdminPage     from '../pages/MisEventosAdminPage'
import GeozonasPage        from '../pages/GeozonasPage'
import AprobarGeozonasPage from '../pages/AprobarGeozonasPage'

// Ruta de inicio por rol: SUPER_ADMIN ve el Dashboard, ADMIN va a su panel limitado
function inicioDeRol(user) {
  return user?.rol === 'ADMIN' ? '/mis-solicitudes' : '/'
}

function RequireAuth({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  // Forzar cambio de contraseña si es temporal
  if (user.contrasenaTemporaria && window.location.pathname !== '/cambiar-contrasena') {
    return <Navigate to="/cambiar-contrasena" replace />
  }
  return children
}

// Rutas exclusivas de SUPER_ADMIN — si un ADMIN llega aquí (link viejo, etc.)
// se redirige a su panel en vez de dejar que el backend responda 403 (el
// interceptor de api.js desloguea automáticamente ante cualquier 403).
function RequireSuperAdmin({ children }) {
  const { user } = useAuth()
  if (user?.rol !== 'SUPER_ADMIN') return <Navigate to={inicioDeRol(user)} replace />
  return children
}

function RequireGuest({ children }) {
  const { user } = useAuth()
  return !user ? children : <Navigate to={inicioDeRol(user)} replace />
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rutas públicas */}
        <Route element={<RequireGuest><PublicLayout /></RequireGuest>}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        {/* Cambiar contraseña temporal — sin layout normal (página standalone) */}
        <Route path="/cambiar-contrasena" element={
          <RequireAuthSoft><CambiarContrasenaPage /></RequireAuthSoft>
        } />

        {/* Rutas protegidas */}
        <Route element={<RequireAuth><ProtectedLayout /></RequireAuth>}>
          <Route path="/"           element={<RequireSuperAdmin><DashboardPage /></RequireSuperAdmin>} />
          <Route path="/mapa"       element={<RequireSuperAdmin><MapaPage /></RequireSuperAdmin>} />
          <Route path="/zonas"      element={<RequireSuperAdmin><ZonasPage /></RequireSuperAdmin>} />
          <Route path="/solicitudes"element={<RequireSuperAdmin><SolicitudesPage /></RequireSuperAdmin>} />
          <Route path="/historial"  element={<RequireSuperAdmin><HistorialPage /></RequireSuperAdmin>} />
          <Route path="/eventos"    element={<RequireSuperAdmin><EventosPage /></RequireSuperAdmin>} />
          <Route path="/seguridad"  element={<RequireSuperAdmin><SeguridadPage /></RequireSuperAdmin>} />
          <Route path="/geozonas-aprobar" element={<RequireSuperAdmin><AprobarGeozonasPage /></RequireSuperAdmin>} />

          {/* Panel limitado ADMIN (SUPER_ADMIN también puede entrar) */}
          <Route path="/mis-solicitudes" element={<MisSolicitudesAdminPage />} />
          <Route path="/mis-eventos"     element={<MisEventosAdminPage />} />
          <Route path="/geozonas"        element={<GeozonasPage />} />
        </Route>

        <Route path="*" element={<CatchAll />} />
      </Routes>
    </BrowserRouter>
  )
}

function CatchAll() {
  const { user } = useAuth()
  return <Navigate to={user ? inicioDeRol(user) : '/login'} replace />
}

// Solo requiere estar autenticado (sin redirigir por contraseña temporal)
function RequireAuthSoft({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}
