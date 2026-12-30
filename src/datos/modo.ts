import type { BaseSacbe } from './bd'
import type { Ajustes } from './tipos'

/** Con qué nombre se guarda lo que se captura. Nunca el nombre de una persona. */
export const autorDe = (a: Pick<Ajustes, 'modo' | 'scout'>) => (a.modo === 'coach' ? 'Coach' : `Scout ${a.scout}`)

async function huellaDe(pin: string, sal: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sal}:${pin}`))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const pinValido = (pin: string) => /^\d{4}$/.test(pin)

/** Crea el PIN del coach y deja el dispositivo en el modo pedido. */
export async function crearPin(bd: BaseSacbe, pin: string, modo: Ajustes['modo']) {
  if (!pinValido(pin)) throw new Error('El PIN lleva 4 números')
  const sal = crypto.randomUUID()
  await bd.ajustes.update('este', { pin: { sal, huella: await huellaDe(pin, sal) }, modo })
}

/** Entra como coach si el PIN es correcto. */
export async function entrarComoCoach(bd: BaseSacbe, pin: string): Promise<boolean> {
  const guardado = (await bd.ajustes.get('este'))?.pin
  if (!guardado || (await huellaDe(pin, guardado.sal)) !== guardado.huella) return false
  await bd.ajustes.update('este', { modo: 'coach' })
  return true
}

/** PIN olvidado: borra solo lo del coach y conserva todo el scouting. */
export async function borrarLoDelCoach(bd: BaseSacbe) {
  await bd.transaction('rw', bd.valoraciones, bd.ajustes, async () => {
    await bd.valoraciones.clear()
    await bd.ajustes.update('este', { pin: null, modo: 'coach' })
  })
}
