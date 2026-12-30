// ZIP sin comprimir, escrito y leído por partes. Las fotos y videos ya vienen comprimidos, y así
// un archivo grande no tiene que caber completo en la memoria de la tableta.
const tabla = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1
  return n >>> 0
})
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = tabla[(c ^ bytes[i]!) & 255]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const FIN = 0x06054b50

function numeros(campos: [valor: number, bytes: 2 | 4][]): Uint8Array<ArrayBuffer> {
  const v = new DataView(new ArrayBuffer(campos.reduce((s, [, b]) => s + b, 0)))
  let p = 0
  for (const [valor, b] of campos) {
    if (b === 2) v.setUint16(p, valor, true)
    else v.setUint32(p, valor, true)
    p += b
  }
  return new Uint8Array(v.buffer)
}

export async function crearZip(archivos: { nombre: string; contenido: Blob }[]): Promise<Blob> {
  const partes: BlobPart[] = []
  const indice: BlobPart[] = []
  let posicion = 0
  let largoIndice = 0
  for (const { nombre, contenido } of archivos) {
    const n = new TextEncoder().encode(nombre)
    const crc = crc32(new Uint8Array(await contenido.arrayBuffer()))
    // versión 2.0, nombres en UTF-8, sin comprimir, fecha fija 1980-01-01
    const comun: [number, 2 | 4][] = [
      [20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc, 4], [contenido.size, 4], [contenido.size, 4], [n.length, 2], [0, 2],
    ]
    partes.push(numeros([[LOCAL, 4], ...comun]), n, contenido)
    indice.push(numeros([[CENTRAL, 4], [20, 2], ...comun, [0, 2], [0, 2], [0, 2], [0, 4], [posicion, 4]]), n)
    posicion += 30 + n.length + contenido.size
    largoIndice += 46 + n.length
  }
  if (posicion + largoIndice > 0xffffffff) throw new Error('El archivo pasa de 4 GB')
  const fin = numeros([[FIN, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [largoIndice, 4], [posicion, 4], [0, 2]])
  return new Blob([...partes, ...indice, fin], { type: 'application/octet-stream' })
}

/** Abre el índice y devuelve cómo leer cada archivo. Revisa que ninguno esté dañado. */
export async function abrirZip(zip: Blob): Promise<Map<string, () => Promise<Uint8Array<ArrayBuffer>>>> {
  const mal = () => new Error('Archivo dañado o incompleto')
  const vista = async (desde: number, hasta: number) => new DataView(await zip.slice(desde, hasta).arrayBuffer())
  if (zip.size < 22) throw mal()
  const fin = await vista(zip.size - 22, zip.size)
  if (fin.getUint32(0, true) !== FIN) throw mal()
  const [cuantos, largo, inicio] = [fin.getUint16(10, true), fin.getUint32(12, true), fin.getUint32(16, true)]
  if (inicio + largo + 22 !== zip.size) throw mal()
  const v = await vista(inicio, inicio + largo)
  const salida = new Map<string, () => Promise<Uint8Array<ArrayBuffer>>>()
  let p = 0
  for (let i = 0; i < cuantos; i++) {
    if (p + 46 > largo || v.getUint32(p, true) !== CENTRAL || v.getUint16(p + 10, true) !== 0) throw mal()
    const [crc, peso, n, extra, nota, donde] = [
      v.getUint32(p + 16, true), v.getUint32(p + 20, true), v.getUint16(p + 28, true), v.getUint16(p + 30, true),
      v.getUint16(p + 32, true), v.getUint32(p + 42, true),
    ]
    if (p + 46 + n > largo) throw mal()
    const nombre = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, n))
    salida.set(nombre, async () => {
      const cabeza = await vista(donde, donde + 30)
      if (cabeza.byteLength < 30 || cabeza.getUint32(0, true) !== LOCAL) throw mal()
      const desde = donde + 30 + cabeza.getUint16(26, true) + cabeza.getUint16(28, true)
      const bytes = new Uint8Array(await zip.slice(desde, desde + peso).arrayBuffer())
      if (bytes.length !== peso || crc32(bytes) !== crc) throw mal()
      return bytes
    })
    p += 46 + n + extra + nota
  }
  return salida
}
