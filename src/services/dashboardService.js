import api from './api'

export const dashboardService = {
  getStats:       ()       => api.get('/dashboard/stats').then(r => r.data),
  getAlertas:     (zona)   => api.get('/dashboard/alertas', { params: zona ? { zona } : {} }).then(r => r.data),
  getZonas:       ()       => api.get('/dashboard/zonas').then(r => r.data),
  getSolicitudes: (filtro) => api.get('/dashboard/solicitudes', { params: { filtro } }).then(r => r.data),
  getLog:         ()       => api.get('/dashboard/log').then(r => r.data),

  // Alertas SOS con estado ACTIVA o ACEPTADA — persisten en DB entre recargas
  getAlertasActivas: () => api.get('/alertas/activas').then(r => r.data),

  // SUPER_ADMIN acepta una alerta: silencia sirena, cambia estado a ACEPTADA
  aceptarAlerta: (alertaId) => api.post(`/alertas/${alertaId}/aceptar`).then(r => r.data),

  generarCodigo(solicitudId, superAdminId) {
    return api.post(`/dashboard/generar-codigo/${solicitudId}`, { superAdminId }).then(r => r.data)
  },
  rechazar(solicitudId, superAdminId, motivo = '') {
    return api.post(`/dashboard/rechazar/${solicitudId}`, { superAdminId, motivo }).then(r => r.data)
  },
  actualizarCoordenadas(zonaId, latitud, longitud, superAdminId) {
    return api.put(`/dashboard/zonas/${zonaId}/coordenadas`, { latitud, longitud, superAdminId }).then(r => r.data)
  },
  actualizarDetallesZona(zonaId, detalles, superAdminId) {
    return api.put(`/dashboard/zonas/${zonaId}/coordenadas`, { ...detalles, superAdminId }).then(r => r.data)
  },

  // ── Flujo de seguridad: recovery + crear usuario ──────────────────────────
  getSolicitudesEscaladas: (superAdminId) =>
    api.get('/super-admin/solicitudes-escaladas', { params: { superAdminId } }).then(r => r.data),

  aprobarRecuperacion: (solicitudId, superAdminId) =>
    api.post(`/super-admin/aprobar-recuperacion/${solicitudId}`, { superAdminId }).then(r => r.data),

  aprobarCrearUsuario: (solicitudId, superAdminId) =>
    api.post(`/super-admin/aprobar-crear-usuario/${solicitudId}`, { superAdminId }).then(r => r.data),

  aprobarCambioTelefono: (solicitudId, superAdminId) =>
    api.post(`/super-admin/aprobar-cambio-telefono/${solicitudId}`, { superAdminId }).then(r => r.data),

  aprobarEditarDirecto: (solicitudId, superAdminId) =>
    api.post(`/super-admin/aprobar-editar/${solicitudId}`, { superAdminId }).then(r => r.data),

  aprobarEliminarDirecto: (solicitudId, superAdminId) =>
    api.post(`/super-admin/aprobar-eliminar/${solicitudId}`, { superAdminId }).then(r => r.data),

  // ── Eventos Comunitarios ──────────────────────────────────────────────────
  getEventosPendientes: (superAdminId) =>
    api.get('/eventos/pendientes', { params: { superAdminId } }).then(r => r.data),

  getEventosAprobados: () =>
    api.get('/eventos/aprobados').then(r => r.data),

  aprobarEvento: (eventoId, superAdminId, edicion) =>
    api.put(`/eventos/${eventoId}/aprobar`, edicion, { params: { superAdminId } }).then(r => r.data),

  rechazarEvento: (eventoId, superAdminId) =>
    api.put(`/eventos/${eventoId}/rechazar`, {}, { params: { superAdminId } }).then(r => r.data),

  reportarEvento: (datos) =>
    api.post('/eventos/reportar', datos).then(r => r.data),

  rechazarSolicitudAdmin: (solicitudId, superAdminId, motivo = '') =>
    api.post(`/super-admin/rechazar/${solicitudId}`, { superAdminId, motivo }).then(r => r.data),

  // Cambiar contraseña temporal (cualquier rol)
  cambiarContrasenaTemporal: (usuarioId, nuevaContrasena) =>
    api.post('/auth/cambiar-contrasena-temporal', { usuarioId, nuevaContrasena }).then(r => r.data),

  // ── Gestión directa de usuarios desde SUPER_ADMIN ────────────────────────
  crearAdministrador: (datos, superAdminId) =>
    api.post('/super-admin/crear-administrador', { ...datos, superAdminId }).then(r => r.data),

  resetearContrasena: (usuarioId, superAdminId) =>
    api.post(`/super-admin/resetear-contrasena/${usuarioId}`, { superAdminId }).then(r => r.data),

  eliminarUsuario: (usuarioId, superAdminId, motivo) =>
    api.delete(`/super-admin/eliminar-usuario/${usuarioId}`, { data: { superAdminId, motivo } }).then(r => r.data),

  cambiarRol: (usuarioId, nuevoRol, superAdminId) =>
    api.put(`/super-admin/cambiar-rol/${usuarioId}`, { superAdminId, nuevoRol }).then(r => r.data),

  editarUsuario: (usuarioId, datos, superAdminId) =>
    api.put(`/super-admin/editar-usuario/${usuarioId}`, { ...datos, superAdminId }).then(r => r.data),

  cambiarGrupo: (usuarioId, nuevoGrupoId, superAdminId) =>
    api.put(`/super-admin/cambiar-grupo/${usuarioId}`, { superAdminId, nuevoGrupoId }).then(r => r.data),

  // Lista ligera de todos los grupos (sin usuarios) para selección jerárquica
  getGruposSimples: (superAdminId) =>
    api.get('/super-admin/grupos-simples', { params: { superAdminId } }).then(r => r.data),

  // Crear grupo vacío (solo SUPER_ADMIN, sin admin asignado)
  crearGrupo: (datos, superAdminId) =>
    api.post('/super-admin/crear-grupo', { ...datos, superAdminId }).then(r => r.data),
}
