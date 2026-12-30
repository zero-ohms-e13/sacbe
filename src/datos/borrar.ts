import type { BaseSacbe } from './bd'

/** Borra y lo anota, para que no regrese al importar un archivo viejo. */
export const borrarRegistro = (bd: BaseSacbe, tabla: 'contactos' | 'puntajes' | 'medios', id: string) =>
  bd.transaction('rw', bd.table(tabla), bd.borrados, async () => {
    await bd.table(tabla).delete(id)
    await bd.borrados.put({ tabla, id, borrado_at: new Date().toISOString() })
  })
