import { useRef, useState } from 'react'
import { bd } from '../datos/bd'
import { agregarAlEvento } from '../datos/equipos'
import type { Ajustes } from '../datos/tipos'
import { equiposDeCsv } from '../logica/csv'

export function ImportarCsv({ ajustes, propio }: { ajustes: Ajustes; propio: number | undefined }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState('')

  async function leer(archivo: File | undefined) {
    if (!archivo) return
    try {
      const bytes = await archivo.arrayBuffer()
      let texto: string
      // Excel en Windows a veces guarda los acentos con otra codificación.
      try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { texto = new TextDecoder('windows-1252').decode(bytes) }
      const { equipos, malos } = equiposDeCsv(texto)
      let nuevos = 0
      const ajenos = equipos.filter((e) => e.numero !== propio)
      for (const e of ajenos) if ((await agregarAlEvento(bd, ajustes, e)) === 'nuevo') nuevos++
      const repetidos = ajenos.length - nuevos
      setAviso([
        `Se agregaron ${nuevos}.`,
        repetidos > 0 && `${repetidos} ya ${repetidos === 1 ? 'estaba' : 'estaban'}.`,
        malos.length > 0 && `Revisa ${malos.length === 1 ? 'el renglón' : 'los renglones'} ${malos.slice(0, 8).join(', ')}: falta el número o el nombre.`,
      ].filter(Boolean).join(' '))
    } catch {
      setAviso('No se pudo leer ese archivo.')
    }
    entrada.current!.value = ''
  }

  return (
    <div className="mt-10">
      <h2 className="text-2xl">Traer de un archivo</h2>
      <p className="mt-1 mb-3 text-lg text-suave">Un CSV de Excel o Google Sheets con las columnas numero, nombre, escuela y ciudad.</p>
      <input ref={entrada} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-label="Archivo CSV"
        onChange={(e) => void leer(e.target.files?.[0])} />
      <button className="boton bg-superficie" onClick={() => entrada.current!.click()}>Elegir archivo CSV</button>
      <p role="status" className="mt-3 text-lg font-semibold empty:hidden">{aviso}</p>
    </div>
  )
}
