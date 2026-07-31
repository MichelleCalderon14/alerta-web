import api from './api'

// Endpoints exclusivos del panel limitado de ADMIN (Solicitudes de su zona,
// Eventos de su zona). Distinto de dashboardService, que es para SUPER_ADMIN.
export const adminService = {
  misSolicitudes: (adminId) =>
    api.get('/admin/mis-solicitudes', { params: { adminId } }).then(r => r.data),

  escalarSolicitud: (solicitudId, adminId) =>
    api.post(`/admin/escalar/${solicitudId}`, {}, { params: { adminId } }).then(r => r.data),

  rechazarSolicitud: (solicitudId, adminId, motivo = '') =>
    api.post(`/admin/rechazar/${solicitudId}`, { motivo }, { params: { adminId } }).then(r => r.data),

  eventosPendientes: (adminId) =>
    api.get('/eventos/pendientes', { params: { adminId } }).then(r => r.data),

  aprobarEvento: (eventoId, adminId) =>
    api.put(`/eventos/${eventoId}/aprobar`, {}, { params: { adminId } }).then(r => r.data),

  rechazarEvento: (eventoId, adminId) =>
    api.put(`/eventos/${eventoId}/rechazar`, {}, { params: { adminId } }).then(r => r.data),
}
