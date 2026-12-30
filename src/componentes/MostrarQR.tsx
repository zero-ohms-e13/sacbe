import qrcode from 'qrcode-generator'
import { useEffect, useRef, useState } from 'react'
import { usarPantallaEncendida } from './usarPantallaEncendida'

const MARGEN = 4 // cuadros en blanco alrededor; sin ellos no se lee
const PUNTO = 6

function pintar(lienzo: HTMLCanvasElement, texto: string) {
  const qr = qrcode(0, 'L')
  qr.addData(texto, 'Alphanumeric')
  qr.make()
  const n = qr.getModuleCount()
  lienzo.width = lienzo.height = (n + MARGEN * 2) * PUNTO
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, lienzo.width, lienzo.height)
  c.fillStyle = '#000'
  for (let f = 0; f < n; f++) for (let x = 0; x < n; x++) if (qr.isDark(f, x)) c.fillRect((x + MARGEN) * PUNTO, (f + MARGEN) * PUNTO, PUNTO, PUNTO)
}

/** Enseña los códigos uno tras otro, sin parar, hasta que el otro dispositivo los tenga todos. */
export function MostrarQR({ codigos, nota, alRecibido, alCerrar }: {
  codigos: string[]; nota?: string; alRecibido: () => void; alCerrar: () => void
}) {
  const ventana = useRef<HTMLDialogElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const [lento, setLento] = useState(false)
  const [actual, setActual] = useState(0)
  usarPantallaEncendida(true)
  useEffect(() => { ventana.current!.showModal() }, [])
  useEffect(() => {
    // Cada vuelta va en otro orden: así no se pierde siempre el mismo si la cámara va al mismo ritmo.
    let vuelta: number[] = []
    const siguiente = () => {
      if (vuelta.length === 0) vuelta = codigos.map((_, i) => i).sort(() => Math.random() - 0.5)
      const i = vuelta.pop()!
      pintar(lienzo.current!, codigos[i]!)
      setActual(i + 1)
    }
    siguiente()
    if (codigos.length === 1) return
    const t = setInterval(siguiente, lento ? 800 : 300)
    return () => clearInterval(t)
  }, [codigos, lento])

  return (
    <dialog ref={ventana} onClose={alCerrar} aria-label="Códigos QR" className="m-0 h-dvh max-h-none w-full max-w-none bg-fondo text-texto">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center gap-4 p-4 bajo:max-w-none bajo:flex-row">
        <canvas ref={lienzo} role="img" aria-label={`Código ${actual} de ${codigos.length}`}
          className="w-full max-w-[min(100%,62dvh)] bg-white [image-rendering:pixelated] bajo:max-w-[calc(100dvh-2rem)] bajo:shrink-0" />
        <div className="w-full">
          <p className="text-center text-lg bajo:text-left">
            {codigos.length === 1 ? 'Un solo código.' : <><strong>{codigos.length} códigos.</strong> Cambian solos y se repiten.</>} En el otro dispositivo: Más → Pasar datos → Leer códigos.
          </p>
          {nota && <p className="mt-2 text-center text-lg font-semibold bajo:text-left">{nota}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="boton boton-principal flex-1 whitespace-nowrap" onClick={() => { alRecibido(); ventana.current!.close() }}>Ya lo recibió</button>
            {codigos.length > 1 && <button className="boton flex-1 bg-superficie whitespace-nowrap" aria-pressed={lento} onClick={() => setLento(!lento)}>{lento ? 'Más rápido' : 'Más despacio'}</button>}
            <button className="boton flex-1 bg-superficie" onClick={() => ventana.current!.close()}>Cerrar</button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
