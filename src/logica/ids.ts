/** El mismo texto da siempre el mismo UUID, para que dos tabletas del mismo equipo coincidan sin internet. */
export async function idFijo(texto: string): Promise<string> {
  const huella = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sacbe:${texto}`))
  const b = new Uint8Array(huella).slice(0, 16)
  b[6] = (b[6]! & 0x0f) | 0x80 // versión 8: UUID propio
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = [...b].map((n) => n.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
