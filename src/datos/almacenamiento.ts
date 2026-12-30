export interface EstadoAlmacen {
  protegido: boolean
  usado: number
  disponible: number
}

/** Pide al navegador que no borre los datos y dice cuánto espacio se ha usado. */
export async function revisarAlmacen(): Promise<EstadoAlmacen | null> {
  if (!navigator.storage?.estimate) return null
  const protegido = (await navigator.storage.persisted?.()) || (await navigator.storage.persist?.()) || false
  const { usage = 0, quota = 0 } = await navigator.storage.estimate()
  return { protegido, usado: usage, disponible: Math.max(quota - usage, 0) }
}

export function tamano(bytes: number): string {
  const [n, u] = bytes >= 1e9 ? [bytes / 1e9, 'GB'] : bytes >= 1e6 ? [bytes / 1e6, 'MB'] : [bytes / 1e3, 'KB']
  return `${n.toLocaleString('es-MX', { maximumFractionDigits: n < 10 ? 1 : 0 })} ${u}`
}
