// Login usa la misma instancia de Axios que el resto del dashboard.
// El backend retorna 401 para credenciales incorrectas (no 403),
// así que el interceptor de 403 no interfiere con el flujo de login.
import api from './api'

export const authService = {
  async login(correo, contrasena) {
    const res = await api.post('/auth/login', { correo, contrasena })
    return res.data
  },
}
