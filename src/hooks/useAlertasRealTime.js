import { useEffect, useRef, useState } from 'react'
import { Client } from '@stomp/stompjs'

// Construye la URL WebSocket nativa: http://... → ws://...
const API_BASE = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:8081`).replace(/\/+$/, '')
const WS_URL   = API_BASE.replace(/^http/, 'ws') + '/ws-stomp'

function playAlertSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()

    const beep = (freq, start, dur) => {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.25, ctx.currentTime + start)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur)
      osc.start(ctx.currentTime + start)
      osc.stop(ctx.currentTime + start + dur)
    }

    beep(880,  0,    0.15)
    beep(1100, 0.18, 0.15)
    beep(880,  0.36, 0.25)
  } catch {
    // AudioContext no disponible — ignorar silenciosamente
  }
}

/**
 * Conecta al backend via WebSocket nativo + STOMP (sin sockjs-client).
 * Escucha /topic/alertas (global — todas las zonas) y /topic/detener-sos.
 *
 * @param {function} onNuevaAlerta  Callback recibe el UbicacionDTO parseado
 * @param {boolean}  sonidoActivo   Si true, reproduce sonido al llegar alerta
 */
export function useAlertasRealTime(onNuevaAlerta, sonidoActivo = true) {
  const [wsConectado, setWsConectado] = useState(false)
  const callbackRef = useRef(onNuevaAlerta)

  // Mantener referencia actualizada sin reconectar el WebSocket
  useEffect(() => { callbackRef.current = onNuevaAlerta }, [onNuevaAlerta])

  useEffect(() => {
    const client = new Client({
      // WebSocket nativo del browser — NO usa sockjs-client ni APIs de Node
      brokerURL:         WS_URL,
      reconnectDelay:    5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        setWsConectado(true)

        // Alertas SOS de todas las zonas (broadcast global agregado en sesión 10)
        client.subscribe('/topic/alertas', (frame) => {
          try {
            const alerta = JSON.parse(frame.body)
            if (sonidoActivo) playAlertSound()
            callbackRef.current?.(alerta)
          } catch {
            // frame malformado — ignorar
          }
        })

        // Señal de detener SOS para limpiar marcadores del mapa
        client.subscribe('/topic/detener-sos', (frame) => {
          try {
            const dato = JSON.parse(frame.body)
            callbackRef.current?.({ ...dato, tipoAlerta: 'DETENER' })
          } catch { /* ignorar */ }
        })

        // Actualizaciones de posición GPS en tiempo real
        client.subscribe('/topic/ubicacion', (frame) => {
          try {
            const dato = JSON.parse(frame.body)
            callbackRef.current?.({ ...dato, tipoAlerta: 'ACTUALIZAR_UBICACION' })
          } catch { /* ignorar */ }
        })
      },

      onDisconnect:  () => setWsConectado(false),
      onStompError:  () => setWsConectado(false),
    })

    client.activate()
    return () => { client.deactivate() }
  }, [sonidoActivo])

  return { wsConectado }
}
