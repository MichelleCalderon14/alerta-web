import { createContext, useContext, useState } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('alerta_user') || 'null') }
    catch { return null }
  })
  const [loading, setLoading] = useState(false)

  const login = async (correo, contrasena) => {
    setLoading(true)
    try {
      const data = await authService.login(correo, contrasena)
      if (data.rol !== 'SUPER_ADMIN' && data.rol !== 'ADMIN') {
        throw new Error('Acceso restringido. Solo administradores pueden acceder al panel web.')
      }
      localStorage.setItem('alerta_user', JSON.stringify(data))
      setUser(data)
      return data
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('alerta_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
