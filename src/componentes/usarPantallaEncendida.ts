import { useEffect } from 'react'

/** La pantalla no se apaga mientras `activa`. Si el dispositivo no puede, no pasa nada. */
export function usarPantallaEncendida(activa: boolean) {
  useEffect(() => {
    if (!activa) return
    let candado: WakeLockSentinel | undefined
    let vigente = true
    navigator.wakeLock?.request('screen').then((c) => { if (vigente) candado = c; else void c.release() }, () => {})
    return () => { vigente = false; void candado?.release() }
  }, [activa])
}
