import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, Eye, EyeOff, CheckCircle, AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import toast from 'react-hot-toast'

const REQUISITOS = [
  { test: v => v.length >= 8,           label: 'Mínimo 8 caracteres'         },
  { test: v => /[A-Z]/.test(v),         label: 'Al menos una mayúscula'       },
  { test: v => /[0-9]/.test(v),         label: 'Al menos un número'           },
  { test: v => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(v), label: 'Al menos un símbolo especial' },
]

export default function CambiarContrasenaPage() {
  const { user, login, logout } = useAuth()
  const navigate = useNavigate()

  const [form, setForm]       = useState({ nueva: '', confirmar: '' })
  const [showNueva, setShowNueva]         = useState(false)
  const [showConfirmar, setShowConfirmar] = useState(false)
  const [guardando, setGuardando]         = useState(false)

  const requisitesCumplidos = REQUISITOS.every(r => r.test(form.nueva))
  const coinciden = form.nueva === form.confirmar && form.confirmar.length > 0

  const handleSubmit = async e => {
    e.preventDefault()
    if (!requisitesCumplidos) {
      toast.error('La contraseña no cumple los requisitos de seguridad')
      return
    }
    if (!coinciden) {
      toast.error('Las contraseñas no coinciden')
      return
    }

    setGuardando(true)
    try {
      await api.post('/auth/cambiar-contrasena-temporal', {
        usuarioId: user.id,
        nuevaContrasena: form.nueva,
      })

      // Actualizar el usuario en localStorage para quitar el flag temporal
      const updatedUser = { ...user, contrasenaTemporaria: false }
      localStorage.setItem('alerta_user', JSON.stringify(updatedUser))

      toast.success('Contraseña actualizada. Iniciando sesión…')
      navigate('/')
      window.location.reload()
    } catch (err) {
      const msg = err.response?.data || 'Error al cambiar la contraseña'
      toast.error(typeof msg === 'string' ? msg : 'Error al cambiar la contraseña')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Aviso de seguridad */}
        <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl mb-6">
          <AlertTriangle size={18} className="text-amber-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Contraseña temporal activa</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Debes establecer una contraseña personal antes de continuar.
            </p>
          </div>
        </div>

        <div className="card">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-surface-100">
            <div className="w-10 h-10 bg-brand-50 border border-brand-200 rounded-xl
                            flex items-center justify-center shrink-0">
              <KeyRound size={20} className="text-brand-600" />
            </div>
            <div>
              <h1 className="font-semibold text-ink-primary">Crea tu nueva contraseña</h1>
              <p className="text-xs text-ink-secondary">Hola, {user?.nombre}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Nueva contraseña */}
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                Nueva contraseña
              </label>
              <div className="relative">
                <input
                  type={showNueva ? 'text' : 'password'}
                  className="input pr-10"
                  placeholder="••••••••••••"
                  value={form.nueva}
                  onChange={e => setForm(f => ({ ...f, nueva: e.target.value }))}
                  required
                  autoFocus
                />
                <button type="button"
                        onClick={() => setShowNueva(p => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary">
                  {showNueva ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {/* Requisitos */}
              {form.nueva.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {REQUISITOS.map((r, i) => {
                    const ok = r.test(form.nueva)
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <CheckCircle size={13} className={ok ? 'text-brand-600' : 'text-surface-300'} />
                        <span className={`text-xs ${ok ? 'text-brand-700' : 'text-ink-muted'}`}>
                          {r.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Confirmar */}
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                Confirmar contraseña
              </label>
              <div className="relative">
                <input
                  type={showConfirmar ? 'text' : 'password'}
                  className={`input pr-10 ${
                    form.confirmar.length > 0
                      ? coinciden ? 'border-brand-300' : 'border-red-300'
                      : ''
                  }`}
                  placeholder="••••••••••••"
                  value={form.confirmar}
                  onChange={e => setForm(f => ({ ...f, confirmar: e.target.value }))}
                  required
                />
                <button type="button"
                        onClick={() => setShowConfirmar(p => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary">
                  {showConfirmar ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {form.confirmar.length > 0 && !coinciden && (
                <p className="text-xs text-red-600 mt-1">Las contraseñas no coinciden</p>
              )}
            </div>

            <button
              type="submit"
              disabled={guardando || !requisitesCumplidos || !coinciden}
              className="btn-primary w-full justify-center py-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {guardando ? 'Guardando…' : 'Establecer contraseña y continuar'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-surface-100 text-center">
            <button
              onClick={() => { logout(); window.location.href = '/login' }}
              className="text-xs text-ink-muted hover:text-ink-secondary transition-colors"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
