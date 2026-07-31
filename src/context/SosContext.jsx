import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from './AuthContext'
import { dashboardService } from '../services/dashboardService'
import { useAlertasRealTime } from '../hooks/useAlertasRealTime'

const SosContext = createContext(null)

// ─── Provider ────────────────────────────────────────────────────────────────
export function SosProvider({ children }) {
  const { user } = useAuth()

  // Lista de alertas activas (ACTIVA + ACEPTADA) — cargadas de DB + actualizadas en tiempo real
  const [alertasActivas, setAlertasActivas] = useState([])
  // Alerta que disparó el overlay de emergencia (null = overlay cerrado)
  const [alertaEmergencia, setAlertaEmergencia] = useState(null)
  const [sirenActiva,    setSirenActiva]    = useState(false)
  // true cuando el navegador bloquea autoplay y el usuario debe hacer clic para activar el sonido
  const [audioBlockeado, setAudioBlockeado] = useState(false)

  const sirenRef        = useRef(null)   // Audio element activo (null = no sonando)
  const audioRef        = useRef(null)   // Audio element pre-creado (persistente)
  const audioUnlocked   = useRef(false)  // true después de primer gesto del usuario
  const cargadoRef      = useRef(false)

  // Pre-crear el elemento Audio una sola vez para que el navegador lo cargue en caché
  useEffect(() => {
    const a = new Audio('/sirena_comunitaria.mp3')
    a.loop    = true
    a.volume  = 1.0
    a.preload = 'auto'
    audioRef.current = a
    return () => { try { a.pause() } catch { /* ignorar */ } }
  }, [])

  // Desbloquear audio en el primer gesto del usuario (click / teclado / touch)
  useEffect(() => {
    const unlock = () => {
      if (audioUnlocked.current || !audioRef.current) return
      const a = audioRef.current
      a.play()
        .then(() => { a.pause(); a.currentTime = 0; audioUnlocked.current = true })
        .catch(() => { /* el navegador sigue bloqueando — se pedirá clic manual */ })
    }
    document.addEventListener('click',      unlock)
    document.addEventListener('keydown',    unlock)
    document.addEventListener('touchstart', unlock, { passive: true })
    return () => {
      document.removeEventListener('click',      unlock)
      document.removeEventListener('keydown',    unlock)
      document.removeEventListener('touchstart', unlock)
    }
  }, [])

  // idsConocidosRef: IDs de alerta ya vistos — permite detectar cuáles son
  // GENUINAMENTE nuevas entre un sondeo y otro, para sonar la sirena por esta
  // vía de respaldo aunque el WebSocket esté caído (no depender solo del push
  // en vivo — el WS puede desconectarse sin que el resto del panel deje de
  // funcionar, ej. con Cloudflare Tunnel).
  const idsConocidosRef = useRef(new Set())

  // ── Sirena ──────────────────────────────────────────────────────────────
  const iniciarSirena = useCallback(() => {
    if (sirenRef.current) return   // ya está sonando
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = 0
    const promise = audio.play()
    if (promise !== undefined) {
      promise
        .then(() => {
          audioUnlocked.current = true
          sirenRef.current = audio
          setSirenActiva(true)
          setAudioBlockeado(false)
        })
        .catch(() => {
          // Autoplay bloqueado — mostrar indicador para que el usuario active manualmente
          setAudioBlockeado(true)
        })
    } else {
      // Navegador antiguo — play() síncrono
      sirenRef.current = audio
      setSirenActiva(true)
    }
  }, [])

  const detenerSirena = useCallback(() => {
    if (sirenRef.current) {
      try { sirenRef.current.pause(); sirenRef.current.currentTime = 0 } catch { /* ignorar */ }
      sirenRef.current = null
    }
    setSirenActiva(false)
    setAudioBlockeado(false)
  }, [])

  // El usuario hace clic en "Activar sonido" cuando el autoplay estaba bloqueado
  const desbloquearAudio = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = 0
    audio.play()
      .then(() => {
        audioUnlocked.current = true
        sirenRef.current = audio
        setSirenActiva(true)
        setAudioBlockeado(false)
      })
      .catch(() => { /* seguir bloqueado, no hacer nada más */ })
  }, [])

  // Limpiar sirena al desmontar
  useEffect(() => () => {
    if (sirenRef.current) { try { sirenRef.current.pause() } catch { /* ignorar */ } }
  }, [])

  // ── Cargar alertas persistidas en DB al montar y refrescar cada 15 s ──
  // 15s (antes 60s) para que el respaldo se sienta prácticamente en vivo si el
  // WebSocket está caído — sin depender de que alguien recargue la página.
  useEffect(() => {
    if (!user) return
    let primeraCarga = true
    const sincronizar = () =>
      dashboardService.getAlertasActivas()
        .then(data => {
          if (!primeraCarga) {
            // "Nueva" = un ID que nunca vimos antes, sin importar en qué estado
            // esté ahora (puede que ya la haya aceptado otra pestaña/admin en
            // los segundos entre que se creó y este sondeo) — lo importante es
            // que a ESTA sesión le llegó por primera vez.
            const nuevas = data.filter(a => a.id && !idsConocidosRef.current.has(a.id))
            if (nuevas.length > 0) {
              setAlertaEmergencia(nuevas[0])
              iniciarSirena()
            }
          }
          data.forEach(a => { if (a.id) idsConocidosRef.current.add(a.id) })
          primeraCarga = false

          setAlertasActivas(prev => {
            // Mantener alertas recibidas por STOMP que aún no están en DB (id null)
            const sinId = prev.filter(a => !a.id)
            const ids   = new Set(data.map(d => d.id))
            // Combinar: DB (con estado real) + sin-ID (solo STOMP)
            return [...data, ...sinId.filter(a => !ids.has(a.id))]
          })
        })
        .catch(err => console.warn('[SOS] Error sincronizando alertas:', err))
    if (!cargadoRef.current) { cargadoRef.current = true; sincronizar() }
    const id = setInterval(sincronizar, 15_000)
    return () => clearInterval(id)
  }, [user, iniciarSirena])

  // ── Callback WebSocket ───────────────────────────────────────────────────
  const onNuevaAlerta = useCallback((ubicacion) => {

    // Actualización de posición GPS — solo actualizar coords del marcador existente
    if (ubicacion.tipoAlerta === 'ACTUALIZAR_UBICACION') {
      setAlertasActivas(prev => prev.map(a => {
        if (ubicacion.alertaId && a.id === ubicacion.alertaId) {
          return { ...a, latitud: ubicacion.latitud, longitud: ubicacion.longitud }
        }
        if (!ubicacion.alertaId && a.usuario === ubicacion.usuario && a.zona === ubicacion.zona) {
          return { ...a, latitud: ubicacion.latitud, longitud: ubicacion.longitud }
        }
        return a
      }))
      return
    }

    // Señal de "apagar SOS" — eliminar de la lista activa
    if (ubicacion.tipoAlerta === 'DETENER') {
      setAlertasActivas(prev => prev.filter(a => {
        if (ubicacion.alertaId && a.id === ubicacion.alertaId) return false
        if (!ubicacion.alertaId && a.usuario === ubicacion.usuario && a.zona === ubicacion.zona) return false
        return true
      }))
      // Si la alerta que se detuvo era la que tenía el overlay, cerrar
      setAlertaEmergencia(prev =>
        prev && (prev.id === ubicacion.alertaId ||
          (prev.usuario === ubicacion.usuario && prev.zona === ubicacion.zona))
          ? null : prev
      )
      return
    }

    // Nueva alerta SOS — agregar a la lista
    const nueva = {
      id:        ubicacion.alertaId ?? null,
      usuario:   ubicacion.usuario,
      zona:      ubicacion.zona,
      latitud:   ubicacion.latitud,
      longitud:  ubicacion.longitud,
      tipoAlerta: ubicacion.tipoAlerta || 'SOS',
      estado:    'ACTIVA',
      fechaFormateada: new Date().toLocaleString('es-EC', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      }),
      _ts: Date.now(),
    }

    setAlertasActivas(prev => {
      // Evitar duplicados por ID
      const filtrado = prev.filter(a => !(a.id && a.id === nueva.id))
      return [nueva, ...filtrado]
    })

    // Abrir overlay de emergencia y activar sirena
    setAlertaEmergencia(nueva)
    iniciarSirena()
  }, [iniciarSirena])

  const { wsConectado } = useAlertasRealTime(onNuevaAlerta, false)

  // ── Acción: SUPER_ADMIN acepta una alerta ────────────────────────────────
  const aceptarAlerta = useCallback(async (alertaId) => {
    try {
      if (alertaId) await dashboardService.aceptarAlerta(alertaId)
    } catch (err) {
      console.warn('[SOS] Error aceptando alerta:', err)
    }
    // Cambiar estado localmente (no esperar al servidor)
    setAlertasActivas(prev => prev.map(a =>
      a.id === alertaId ? { ...a, estado: 'ACEPTADA' } : a
    ))
    detenerSirena()
    setAlertaEmergencia(null)
  }, [detenerSirena])

  // Cerrar overlay sin aceptar (solo silenciar temporalmente)
  const cerrarOverlay = useCallback(() => {
    detenerSirena()
    setAlertaEmergencia(null)
  }, [detenerSirena])

  const totalActivas = alertasActivas.filter(a => a.estado === 'ACTIVA').length

  return (
    <SosContext.Provider value={{
      alertasActivas,
      alertaEmergencia,
      sirenActiva,
      audioBlockeado,
      wsConectado,
      totalActivas,
      aceptarAlerta,
      cerrarOverlay,
      iniciarSirena,
      detenerSirena,
      desbloquearAudio,
    }}>
      {children}
    </SosContext.Provider>
  )
}

export const useSos = () => {
  const ctx = useContext(SosContext)
  if (!ctx) throw new Error('useSos debe usarse dentro de SosProvider')
  return ctx
}
