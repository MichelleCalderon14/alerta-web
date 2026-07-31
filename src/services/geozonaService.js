import api from './api'

export const geozonaService = {
  crear: (adminId, color, puntos) =>
    api.post('/geozonas', { adminId, color, puntos }).then(r => r.data),

  mias: (adminId) =>
    api.get('/geozonas/mias', { params: { adminId } }).then(r => r.data),

  pendientes: (superAdminId) =>
    api.get('/geozonas/pendientes', { params: { superAdminId } }).then(r => r.data),

  aprobar: (geozonaId, superAdminId) =>
    api.put(`/geozonas/${geozonaId}/aprobar`, {}, { params: { superAdminId } }).then(r => r.data),

  rechazar: (geozonaId, superAdminId, motivo = '') =>
    api.put(`/geozonas/${geozonaId}/rechazar`, { motivo }, { params: { superAdminId } }).then(r => r.data),

  eliminar: (geozonaId, superAdminId) =>
    api.delete(`/geozonas/${geozonaId}`, { params: { superAdminId } }).then(r => r.data),

  aprobadas: (provincia) =>
    api.get('/geozonas/aprobadas', { params: { provincia } }).then(r => r.data),

  // Para pintar el mapa: geozonas del mismo color ya fusionadas en una sola figura
  aprobadasFusionadas: (provincia) =>
    api.get('/geozonas/aprobadas-fusionadas', { params: { provincia } }).then(r => r.data),
}
