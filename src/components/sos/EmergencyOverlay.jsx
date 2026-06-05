import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, MapPin, User, Clock, Shield, Volume2, VolumeX, X } from 'lucide-react'
import { useSos } from '../../context/SosContext'

export default function EmergencyOverlay() {
  const { alertaEmergencia, sirenActiva, audioBlockeado, aceptarAlerta, cerrarOverlay, desbloquearAudio } = useSos()
  const navigate = useNavigate()
  const pulseRef = useRef(null)

  // Hace vibrar/parpadear el overlay mientras la sirena está activa
  useEffect(() => {
    if (!alertaEmergencia) return
    document.title = sirenActiva ? '🚨 ALERTA SOS — SUPER ADMIN' : 'Alerta Cuenca — Dashboard'
    return () => { document.title = 'Alerta Cuenca — Dashboard' }
  }, [alertaEmergencia, sirenActiva])

  if (!alertaEmergencia) return null

  const a = alertaEmergencia
  const tieneUbicacion = a.latitud && a.longitud

  const handleVerEnMapa = () => {
    if (!tieneUbicacion) return
    const params = new URLSearchParams({ lat: a.latitud, lng: a.longitud, zoom: '16' })
    navigate(`/mapa?${params}`)
    cerrarOverlay()
  }

  const handleAceptar = () => aceptarAlerta(a.id)

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop oscuro semitransparente */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" />

      {/* Card de emergencia */}
      <div className="relative w-full max-w-lg mx-4 animate-slide-up">
        {/* Borde pulsante exterior */}
        <div className={`absolute -inset-1 rounded-2xl ${sirenActiva ? 'animate-pulse bg-red-500/40' : 'bg-red-200/40'}`} />

        <div className="relative bg-white rounded-2xl shadow-2xl overflow-hidden border-2 border-red-300">
          {/* Header rojo de emergencia */}
          <div className="bg-gradient-to-r from-red-600 to-red-700 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* Ícono pulsante */}
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                    <AlertTriangle size={22} className="text-white" />
                  </div>
                  {sirenActiva && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-yellow-400 animate-ping" />
                  )}
                </div>
                <div>
                  <p className="text-white font-bold text-lg tracking-wide">🚨 ALERTA SOS ACTIVA</p>
                  <p className="text-red-200 text-xs">
                    {sirenActiva ? '⚡ Sirena activa — requiere atención inmediata' : 'Alerta registrada'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Indicador sonido */}
                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium
                  ${sirenActiva ? 'bg-white/20 text-white' : 'bg-white/10 text-red-200'}`}>
                  {sirenActiva ? <Volume2 size={12} /> : <VolumeX size={12} />}
                  {sirenActiva ? 'Sonando' : 'Silenciada'}
                </div>

                {/* Cerrar sin aceptar */}
                <button onClick={cerrarOverlay}
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                        title="Cerrar overlay (no acepta la alerta)">
                  <X size={16} className="text-white" />
                </button>
              </div>
            </div>
          </div>

          {/* Cuerpo con información de la alerta */}
          <div className="px-6 py-5 space-y-4">
            {/* Datos del usuario */}
            <div className="grid grid-cols-2 gap-3">
              <InfoBox icon={User} label="Usuario" value={a.usuario} color="red" />
              <InfoBox icon={Shield} label="Zona" value={a.zona} color="blue" />
              <InfoBox icon={Clock} label="Hora" value={a.fechaFormateada || 'Ahora mismo'} color="amber" />
              <InfoBox
                icon={MapPin}
                label="Ubicación"
                value={tieneUbicacion
                  ? `${Number(a.latitud).toFixed(4)}, ${Number(a.longitud).toFixed(4)}`
                  : 'Sin coordenadas GPS'}
                color={tieneUbicacion ? 'brand' : 'gray'}
              />
            </div>

            {/* Tipo de alerta */}
            <div className="flex items-center gap-2 px-4 py-2.5 bg-red-50 border border-red-200 rounded-xl">
              <AlertTriangle size={16} className="text-red-600 shrink-0" />
              <span className="text-sm font-semibold text-red-700">
                Tipo: {a.tipoAlerta || 'Botón de pánico SOS'}
              </span>
            </div>

            {/* Aviso de audio bloqueado por el navegador */}
            {audioBlockeado && (
              <button
                onClick={desbloquearAudio}
                className="w-full flex items-center justify-center gap-2 px-4 py-3
                           bg-yellow-400 hover:bg-yellow-500 text-yellow-900 font-bold
                           rounded-xl border border-yellow-500 transition-all text-sm
                           animate-pulse"
              >
                <Volume2 size={18} />
                Toca aquí para activar el sonido de alerta
              </button>
            )}

            {/* Botones de acción */}
            <div className="flex gap-3 pt-1">
              {/* ACEPTAR ALERTA — acción principal */}
              <button
                onClick={handleAceptar}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3
                           bg-red-600 hover:bg-red-700 active:bg-red-800
                           text-white font-bold rounded-xl transition-all duration-200
                           shadow-lg hover:shadow-xl text-sm uppercase tracking-wide"
              >
                <Shield size={18} />
                ACEPTAR ALERTA
              </button>

              {/* VER EN MAPA */}
              {tieneUbicacion && (
                <button
                  onClick={handleVerEnMapa}
                  className="flex items-center justify-center gap-2 px-4 py-3
                             bg-white hover:bg-surface-50 border-2 border-surface-200 hover:border-brand-300
                             text-ink-secondary hover:text-brand-700 font-medium rounded-xl
                             transition-all duration-200 text-sm"
                >
                  <MapPin size={16} />
                  Ver mapa
                </button>
              )}
            </div>

            <p className="text-xs text-ink-muted text-center">
              "Aceptar alerta" silencia la sirena y marca la alerta como atendida.
              Seguirá visible en el panel SOS mientras esté activa.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoBox({ icon: Icon, label, value, color }) {
  const colors = {
    red:   'bg-red-50   border-red-200   text-red-700',
    blue:  'bg-blue-50  border-blue-200  text-blue-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700',
    brand: 'bg-brand-50 border-brand-200 text-brand-700',
    gray:  'bg-surface-50 border-surface-200 text-ink-secondary',
  }
  const iconColors = {
    red:   'text-red-500',
    blue:  'text-blue-500',
    amber: 'text-amber-500',
    brand: 'text-brand-600',
    gray:  'text-ink-muted',
  }
  return (
    <div className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl border ${colors[color]}`}>
      <Icon size={15} className={`${iconColors[color]} shrink-0 mt-0.5`} />
      <div className="min-w-0">
        <p className="text-xs text-ink-muted">{label}</p>
        <p className="text-sm font-semibold truncate">{value || '—'}</p>
      </div>
    </div>
  )
}
