import type { BaseSacbe } from './bd'
import type { Contacto } from './tipos'

// WhatsApp no se ofrece a propósito: suele ser el teléfono personal de alguien.
export const tiposContacto = {
  instagram: 'Instagram', correo: 'Correo', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube',
  web: 'Página web', linkedin: 'LinkedIn', x: 'X', discord: 'Discord', otro: 'Otro',
} as const
export type TipoContacto = keyof typeof tiposContacto

const sitios: Partial<Record<Contacto['tipo'], string>> = {
  instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@', x: 'https://x.com/',
}

/** Dirección para abrir el contacto, o null si solo es texto. Nunca abre algo que no sea https o correo. */
export function enlaceDe({ tipo, valor }: Pick<Contacto, 'tipo' | 'valor'>): string | null {
  if (tipo === 'correo') return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(valor) ? `mailto:${valor}` : null
  if (/^https?:\/\/\S+$/i.test(valor)) return valor
  const sitio = sitios[tipo]
  if (sitio && /^@?[\w.-]+$/.test(valor)) return sitio + valor.replace(/^@/, '')
  if ((tipo === 'web' || sitio) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(valor)) return `https://${valor}`
  return null
}

export async function agregarContacto(bd: BaseSacbe, equipo_id: string, tipo: TipoContacto, texto: string): Promise<'nuevo' | 'ya_estaba'> {
  const valor = texto.trim()
  return bd.transaction('rw', bd.contactos, async () => {
    if (await bd.contactos.where('[equipo_id+tipo+valor]').equals([equipo_id, tipo, valor]).first()) return 'ya_estaba'
    await bd.contactos.add({ id: crypto.randomUUID(), equipo_id, tipo, valor, publico: false, actualizado_at: new Date().toISOString() })
    return 'nuevo'
  })
}

export const quitarContacto = (bd: BaseSacbe, id: string) =>
  bd.transaction('rw', bd.contactos, bd.borrados, async () => {
    await bd.contactos.delete(id)
    await bd.borrados.put({ tabla: 'contactos', id, borrado_at: new Date().toISOString() })
  })
