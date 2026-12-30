export interface EquipoCsv { numero: number; nombre: string; escuela: string | null; ciudad: string | null }

/** Separa un CSV con comillas, comas o punto y coma (Excel en español usa punto y coma). */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '')
  const primera = limpio.slice(0, limpio.search(/\r|\n|$/))
  const separador = [',', ';', '\t'].sort((a, b) => primera.split(b).length - primera.split(a).length)[0]!
  const filas: string[][] = [[]]
  let celda = ''
  let comillas = false
  const cerrar = () => { filas.at(-1)!.push(celda.trim()); celda = '' }
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i]!
    if (comillas) {
      if (c !== '"') celda += c
      else if (limpio[i + 1] === '"') { celda += '"'; i++ } else comillas = false
    } else if (c === '"' && celda.trim() === '') { comillas = true; celda = '' }
    else if (c === separador) cerrar()
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++
      cerrar()
      filas.push([])
    } else celda += c
  }
  cerrar()
  return filas.filter((f) => f.some(Boolean))
}

/** Columnas: numero, nombre, escuela, ciudad. El encabezado es opcional y puede venir en otro orden. */
export function equiposDeCsv(texto: string): { equipos: EquipoCsv[]; malos: number[] } {
  const filas = leerCsv(texto)
  const nombres = (filas[0] ?? []).map((c) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
  const conEncabezado = nombres.includes('numero')
  const col = (n: string, i: number) => (conEncabezado ? nombres.indexOf(n) : i)
  const [iNumero, iNombre, iEscuela, iCiudad] = [col('numero', 0), col('nombre', 1), col('escuela', 2), col('ciudad', 3)]
  const equipos: EquipoCsv[] = []
  const malos: number[] = []
  filas.forEach((f, i) => {
    if (conEncabezado && i === 0) return
    const numero = /^\d{1,5}$/.test(f[iNumero!] ?? '') ? Number(f[iNumero!]) : 0
    const nombre = f[iNombre!] ?? ''
    if (!numero || !nombre) malos.push(i + 1)
    else equipos.push({ numero, nombre, escuela: f[iEscuela!] || null, ciudad: f[iCiudad!] || null })
  })
  return { equipos, malos }
}

/** Una celda segura: Excel ejecutaría como fórmula un texto que empiece con = + - @. */
export function celda(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'number') return String(v)
  const t = /^\s*[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",;\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t
}

/** El BOM del inicio hace que Excel lea bien los acentos. */
export const escribirCsv = (filas: (string | number | null | undefined)[][]) =>
  `\uFEFF${filas.map((f) => f.map(celda).join(',')).join('\r\n')}\r\n`
