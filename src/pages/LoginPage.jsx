import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Bell, Eye, EyeOff, Shield, KeyRound, X, Mail, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'

export default function LoginPage() {
  const { login, loading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm]         = useState({ correo: '', contrasena: '' })
  const [showPass, setShowPass] = useState(false)
  const [error, setError]       = useState('')
  const [showRecovery, setShowRecovery] = useState(false)

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    try {
      await login(form.correo, form.contrasena)
      toast.success('Bienvenido al panel de control')
      navigate('/')
    } catch (err) {
      const msg = err.message || err.response?.data || 'Error de autenticación'
      setError(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="w-full max-w-md px-4">
      {/* Logo */}
      <div className="flex flex-col items-center mb-10">
        <div className="w-16 h-16 bg-brand-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-brand-600/30">
          <Bell size={32} className="text-white" />
        </div>
        <h1 className="text-2xl font-bold text-ink-primary">Alerta Cuenca</h1>
        <p className="text-sm text-ink-secondary mt-1">Centro de Control Administrativo</p>
      </div>

      {/* Card */}
      <div className="card border border-surface-500/60 shadow-2xl">
        <div className="flex items-center gap-2 mb-6 pb-4 border-b border-surface-500/40">
          <Shield size={16} className="text-brand-500" />
          <p className="text-sm text-ink-secondary">Acceso restringido al panel de administración</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              Correo electrónico
            </label>
            <input
              type="email"
              className="input"
              placeholder="admin@ejemplo.com"
              value={form.correo}
              onChange={e => setForm(f => ({ ...f, correo: e.target.value }))}
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                className="input pr-10"
                placeholder="••••••••"
                value={form.contrasena}
                onChange={e => setForm(f => ({ ...f, contrasena: e.target.value }))}
                required
              />
              <button type="button"
                      onClick={() => setShowPass(p => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-2.5 mt-2">
            {loading ? 'Verificando…' : 'Ingresar al panel'}
          </button>
        </form>

        {/* Link recuperación */}
        <div className="mt-4 pt-4 border-t border-surface-100 text-center">
          <button
            onClick={() => setShowRecovery(true)}
            className="text-xs text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1.5 mx-auto transition-colors"
          >
            <KeyRound size={13} />
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </div>

      <p className="text-center text-xs text-ink-muted mt-6">
        Solo cuentas con rol ADMIN o SUPER_ADMIN pueden acceder a este panel.
      </p>

      {/* Modal de recuperación */}
      {showRecovery && (
        <RecoveryModal onClose={() => setShowRecovery(false)} />
      )}
    </div>
  )
}

function RecoveryModal({ onClose }) {
  const [correo, setCorreo]     = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado]   = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)

  const handleSubmit = async e => {
    e.preventDefault()
    if (!correoValido) return
    setEnviando(true)
    setErrorMsg('')
    try {
      await api.post('/auth/recuperar-contrasena', { correo })
      setEnviado(true)
    } catch (err) {
      const status = err.response?.status
      const msg    = err.response?.data
      if (status === 429) {
        setErrorMsg('Demasiadas solicitudes. Espera unas horas antes de intentar nuevamente.')
      } else {
        setErrorMsg(typeof msg === 'string' ? msg : 'Error al enviar la solicitud. Intenta más tarde.')
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={!enviando ? onClose : undefined} />

      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-surface-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-brand-50 border border-brand-200 rounded-lg flex items-center justify-center">
              <KeyRound size={16} className="text-brand-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">Recuperar contraseña</h2>
              <p className="text-xs text-ink-muted">Sistema automático de recuperación</p>
            </div>
          </div>
          {!enviando && (
            <button onClick={onClose}
                    className="w-7 h-7 rounded-full hover:bg-surface-100 flex items-center justify-center transition-colors">
              <X size={15} className="text-ink-muted" />
            </button>
          )}
        </div>

        {/* Cuerpo */}
        <div className="px-6 py-5">
          {enviado ? (
            <div className="text-center py-3">
              <div className="w-14 h-14 bg-brand-50 border-2 border-brand-200 rounded-full
                              flex items-center justify-center mx-auto mb-4">
                <CheckCircle size={26} className="text-brand-600" />
              </div>
              <h3 className="font-semibold text-ink-primary mb-2">Solicitud procesada</h3>
              <p className="text-sm text-ink-secondary leading-relaxed mb-1">
                Si el correo <strong className="text-ink-primary">{correo}</strong> está registrado,
                el administrador de tu zona recibirá la solicitud.
              </p>
              <p className="text-xs text-ink-muted leading-relaxed mb-5">
                Una vez aprobada, recibirás una contraseña temporal directamente en tu correo.
                Deberás cambiarla al iniciar sesión.
              </p>
              <button onClick={onClose} className="btn-primary mx-auto px-8">
                Entendido
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm text-ink-secondary mb-5 leading-relaxed">
                Ingresa tu correo electrónico registrado en el sistema. El proceso de recuperación
                se iniciará automáticamente.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="email"
                      className={`input pl-9 ${correo && !correoValido ? 'border-red-300 focus:border-red-400' : ''}`}
                      placeholder="tucorreo@ejemplo.com"
                      value={correo}
                      onChange={e => { setCorreo(e.target.value); setErrorMsg('') }}
                      disabled={enviando}
                      autoFocus
                      required
                    />
                  </div>
                  {correo && !correoValido && (
                    <p className="text-xs text-red-500 mt-1">Ingresa un correo válido</p>
                  )}
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 px-3 py-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                    <AlertCircle size={13} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-start gap-2.5 px-3 py-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
                  <Shield size={13} className="shrink-0 mt-0.5" />
                  <span>El sistema identificará tu zona automáticamente y notificará a tu administrador.
                  La contraseña temporal llegará a este correo una vez aprobada.</span>
                </div>

                <button
                  type="submit"
                  disabled={enviando || !correoValido}
                  className="btn-primary w-full justify-center py-2.5 disabled:opacity-60"
                >
                  {enviando
                    ? <><Loader2 size={14} className="animate-spin" /> Enviando solicitud…</>
                    : 'Enviar solicitud de recuperación'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
