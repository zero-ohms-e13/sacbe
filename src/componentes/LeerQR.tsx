import jsQR from 'jsqr'
import { useEffect, useRef, useState } from 'react'
import { completo, deCodigos, sumarCodigo, type Avance } from '../intercambio/qr'
import { usarPantallaEncendida } from './usarPantallaEncendida'

type Lector = (v: HTMLVideoElement) => Promise<string[]>
interface Detector { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type ClaseDetector = { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> }

/** Lector hecho en JavaScript, para dispositivos sin lector propio. Va dentro de la app y no se baja aparte: así sirve sin internet desde la primera vez. */
function lectorPropio(): Lector {
  const lienzo = document.createElement('canvas')
  const c = lienzo.getContext('2d', { willReadFrequently: true })!
  return async (v) => {
    const escala = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight))
    lienzo.width = Math.round(v.videoWidth * escala)
    lienzo.height = Math.round(v.videoHeight * escala)
    c.drawImage(v, 0, 0, lienzo.width, lienzo.height)
    const r = jsQR(c.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height, { inversionAttempts: 'dontInvert' })
    return r ? [r.data] : []
  }
}
async function crearLector(): Promise<Lector> {
  const Clase = (window as { BarcodeDetector?: ClaseDetector }).BarcodeDetector
  try {
    if (!Clase || !(await Clase.getSupportedFormats()).includes('qr_code')) return lectorPropio()
    const d = new Clase({ formats: ['qr_code'] })
    let respaldo: Lector | undefined
    // El de Android puede no estar disponible sin internet; si falla, sigue el nuestro.
    return async (v) => {
      if (respaldo) return respaldo(v)
      try { return (await d.detect(v)).map((x) => x.rawValue) } catch { respaldo = lectorPropio(); return [] }
    }
  } catch {
    return lectorPropio()
  }
}

/** Botón que abre la cámara y junta los códigos de otro dispositivo. */
export function LeerQR({ alLeer, ocupado }: { alLeer: (archivo: File) => void; ocupado?: boolean }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" disabled={ocupado} className="boton mt-2 w-full bg-superficie" onClick={() => setAbierto(true)}>Leer códigos QR</button>
      {abierto && <Ventana alLeer={(a) => { setAbierto(false); alLeer(a) }} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

function Ventana({ alLeer, alCerrar }: { alLeer: (archivo: File) => void; alCerrar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [avance, setAvance] = useState<Avance | null>(null)
  const [aviso, setAviso] = useState('')
  const listo = useRef(alLeer)
  useEffect(() => { listo.current = alLeer })
  usarPantallaEncendida(true)

  useEffect(() => {
    ventana.current!.showModal()
    const v = video.current!
    let vigente = true
    let flujo: MediaStream | undefined
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara')
        flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })
        if (!vigente) return flujo.getTracks().forEach((t) => t.stop())
        v.srcObject = flujo
        flujo.getVideoTracks()[0]!.onended = () => setAviso('La cámara se cerró. Cierra esta ventana y ábrela otra vez.')
        const leer = await crearLector()
        let junto: Avance | null = null
        while (vigente) {
          if (v.videoWidth) for (const texto of await leer(v)) junto = sumarCodigo(junto, texto)
          if (!vigente) return
          setAvance(junto)
          if (completo(junto)) {
            const archivo = await deCodigos(junto).catch(() => null)
            if (!vigente) return
            if (archivo) { navigator.vibrate?.(200); return listo.current(archivo) }
            setAviso('Un código se leyó mal. Sigue apuntando: se vuelve a leer todo.')
            junto = null
          }
          await new Promise((r) => setTimeout(r, 40))
        }
      } catch (e) {
        if (vigente) {
          setAviso((e as Error).name === 'NotAllowedError'
            ? 'La app no tiene permiso para usar la cámara. Actívalo en los ajustes del navegador, o pasa los datos con un archivo.'
            : 'No se pudo abrir la cámara. Pasa los datos con un archivo.')
        }
      }
    })()
    return () => {
      vigente = false
      flujo?.getTracks().forEach((t) => { t.onended = null; t.stop() })
    }
  }, [])
  const van = avance?.partes.size ?? 0

  return (
    <dialog ref={ventana} onClose={alCerrar} aria-label="Leer códigos QR" className="m-0 h-dvh max-h-none w-full max-w-none bg-fondo text-texto">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-4 p-4 bajo:max-w-none bajo:flex-row bajo:items-center">
        <video ref={video} autoPlay muted playsInline className="max-h-[60dvh] min-h-40 w-full bg-black object-contain bajo:max-h-[calc(100dvh-2rem)] bajo:min-w-0 bajo:flex-1" />
        <div className="w-full bajo:w-72 bajo:shrink-0">
          <p role="status" className="font-titulo text-3xl font-semibold tabular-nums">{avance ? `${van} de ${avance.total}` : 'Buscando…'}</p>
          <progress aria-label="Códigos leídos" className="mt-2 h-4 w-full accent-acento" max={avance?.total ?? 1} value={van} />
          <p className="mt-2 text-lg">En el otro dispositivo toca "Mostrar códigos QR". Acerca la cámara hasta que el código llene el cuadro y no la muevas.</p>
          <p role="alert" className="mt-2 text-lg font-semibold text-error empty:hidden">{aviso}</p>
          <button type="button" className="boton mt-4 w-full bg-superficie" onClick={() => ventana.current!.close()}>Cerrar</button>
        </div>
      </div>
    </dialog>
  )
}
