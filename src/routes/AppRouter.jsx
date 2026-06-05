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

function RequireAuth({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  // Forzar cambio de contraseña si es temporal
  if (user.contrasenaTemporaria && window.location.pathname !== '/cambiar-contrasena') {
    return <Navigate to="/cambiar-contrasena" replace />
  }
  return children
}

function RequireGuest({ children }) {
  const { user } = useAuth()
  return !user ? children : <Navigate to="/" replace />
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
          <Route path="/"           element={<DashboardPage />} />
          <Route path="/mapa"       element={<MapaPage />} />
          <Route path="/zonas"      element={<ZonasPage />} />
          <Route path="/solicitudes"element={<SolicitudesPage />} />
          <Route path="/historial"  element={<HistorialPage />} />
          <Route path="/seguridad"  element={<SeguridadPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

// Solo requiere estar autenticado (sin redirigir por contraseña temporal)
function RequireAuthSoft({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}
