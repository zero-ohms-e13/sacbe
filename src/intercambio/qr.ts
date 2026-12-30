// Pasa un .sacbe sin fotos como una serie de códigos QR. El orden no importa y se pueden repetir.
const LETRAS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
const VALOR = new Map([...LETRAS].map((l, i) => [l, i]))
/** Bytes por código. Con más, el cuadro sale tan fino que a la cámara le cuesta leerlo. */
const TROZO = 400
/** Más de esto tarda demasiado frente a la cámara: conviene el archivo. */
export const MAX_CODIGOS = 200
const MAX_DATOS = 30_000_000

/** Base45: usa solo las letras que un QR guarda en menos espacio. */
export function a45(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; i += 2) {
    const par = i + 1 < b.length
    const n = par ? b[i]! * 256 + b[i + 1]! : b[i]!
    s += LETRAS[n % 45]! + LETRAS[Math.floor(n / 45) % 45]! + (par ? LETRAS[Math.floor(n / 2025)]! : '')
  }
  return s
}
export function de45(s: string): Uint8Array {
  const b: number[] = []
  for (let i = 0; i < s.length; i += 3) {
    const v = [...s.slice(i, i + 3)].map((l) => VALOR.get(l) ?? NaN)
    const n = v[0]! + v[1]! * 45 + (v[2] ?? 0) * 2025
    if (!(n <= (v.length === 3 ? 65535 : 255))) throw new Error('código dañado')
    if (v.length === 3) b.push(n >> 8, n & 255)
    else b.push(n)
  }
  return Uint8Array.from(b)
}

export async function aCodigos(archivo: Blob): Promise<string[]> {
  const junto = new Uint8Array(await new Response(archivo.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  // Cuatro letras distinguen este envío de uno anterior.
  const envio = Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETRAS[n % 36]).join('')
  const total = Math.ceil(junto.length / TROZO)
  // El punto final evita que un lector recorte un espacio que sí es parte del dato.
  return Array.from({ length: total }, (_, i) => `SACBE1:${envio}:${i + 1}:${total}:${a45(junto.subarray(i * TROZO, (i + 1) * TROZO))}.`)
}

export interface Avance { envio: string; total: number; partes: Map<number, string> }

/** Suma un código a lo que ya se leyó. Uno de otro envío empieza de nuevo; lo que no es de Sacbé se ignora. */
export function sumarCodigo(previo: Avance | null, texto: string): Avance | null {
  const [, envio, i, n, datos] = /^SACBE1:([0-9A-Z]{4}):(\d{1,3}):(\d{1,3}):(.+)\.$/s.exec(texto) ?? []
  const [parte, total] = [Number(i), Number(n)]
  if (!envio || !datos || parte < 1 || parte > total || total > MAX_CODIGOS) return previo
  const base = previo?.envio === envio && previo.total === total ? previo : { envio, total, partes: new Map<number, string>() }
  if (base.partes.has(parte)) return base
  return { ...base, partes: new Map(base.partes).set(parte, datos) }
}
export const completo = (a: Avance | null): a is Avance => !!a && a.partes.size === a.total

/** Arma el .sacbe. El ZIP trae su propia revisión, así que un dato dañado se rechaza al abrirlo. */
export async function deCodigos({ partes, total }: Avance): Promise<File> {
  const trozos = Array.from({ length: total }, (_, i) => de45(partes.get(i + 1)!) as BlobPart)
  const lector = new Blob(trozos).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const salida: BlobPart[] = []
  let peso = 0
  for (;;) {
    const { done, value } = await lector.read()
    if (done) break
    peso += value.length
    if (peso > MAX_DATOS) { await lector.cancel(); throw new Error('demasiado grande') }
    salida.push(value as BlobPart)
  }
  return new File(salida, 'Códigos QR')
}
