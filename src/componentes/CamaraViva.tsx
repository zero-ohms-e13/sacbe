import { useEffect, useRef, useState } from 'react'
import { SEGUNDOS } from '../datos/medios'

const FORMATOS = ['video/mp4;codecs=avc1.42E01F', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']

/** Cámara dentro de la app. Los videos van sin sonido, para no grabar conversaciones. */
export function CamaraViva({ alFoto, alVideo, alFallar }: {
  alFoto: (cuadro: HTMLVideoElement) => Promise<void>
  alVideo: (video: Blob) => Promise<void>
  alFallar: (mensaje: string) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const grabadora = useRef<MediaRecorder>(undefined)
  const [lista, setLista] = useState(false)
  const [quedan, setQuedan] = useState<number>()
  const [ocupada, setOcupada] = useState(false)
  const avisos = useRef({ alVideo, alFallar })
  useEffect(() => { avisos.current = { alVideo, alFallar } })

  useEffect(() => {
    let vigente = true
    let flujo: MediaStream | undefined
    const parar = () => { if (grabadora.current?.state === 'recording') grabadora.current.stop() }
    // Si salen de la app a media grabación, se guarda lo que llevaba.
    const oculta = () => { if (document.hidden) parar() }
    document.addEventListener('visibilitychange', oculta)
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara')
        flujo = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        if (!vigente) return flujo.getTracks().forEach((t) => t.stop())
        video.current!.srcObject = flujo
        flujo.getVideoTracks()[0]!.onended = () => { parar(); avisos.current.alFallar('La cámara se cerró. Ábrela otra vez.') }
      } catch (e) {
        if (vigente) {
          avisos.current.alFallar((e as Error).name === 'NotAllowedError'
            ? 'La app no tiene permiso para usar la cámara. Actívalo en los ajustes del navegador, o usa los botones de abajo.'
            : 'No se pudo abrir la cámara. Puedes usar los botones de abajo.')
        }
      }
    })()
    return () => {
      vigente = false
      document.removeEventListener('visibilitychange', oculta)
      parar()
      flujo?.getTracks().forEach((t) => { t.onended = null; t.stop() })
    }
  }, [])

  function grabar() {
    const actual = grabadora.current
    if (actual?.state === 'recording') return actual.stop()
    const mimeType = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f))
    const nueva = new MediaRecorder(video.current!.srcObject as MediaStream, { mimeType, videoBitsPerSecond: 2_500_000 })
    const partes: Blob[] = []
    let segundos = SEGUNDOS
    const reloj = setInterval(() => { setQuedan(--segundos); if (segundos <= 0 && nueva.state === 'recording') nueva.stop() }, 1000)
    nueva.ondataavailable = (e) => { if (e.data.size) partes.push(e.data) }
    nueva.onstop = () => {
      clearInterval(reloj)
      setQuedan(undefined)
      if (partes.length) void avisos.current.alVideo(new Blob(partes, { type: nueva.mimeType.split(';')[0] }))
    }
    grabadora.current = nueva
    nueva.start()
    setQuedan(segundos)
  }
  async function foto() {
    setOcupada(true)
    await alFoto(video.current!)
    setOcupada(false)
  }
  const grabando = quedan !== undefined

  return (
    <div className="bajo:grid bajo:grid-cols-[1fr_11rem] bajo:gap-3">
      <div className="relative bg-black">
        <video ref={video} autoPlay muted playsInline onLoadedData={() => setLista(true)} className="mx-auto max-h-[60dvh] min-h-40 w-full object-contain" />
        {grabando && (
          <p role="timer" className="absolute top-3 left-3 rounded bg-[#b3261e] px-3 py-1 font-titulo text-2xl font-semibold text-white tabular-nums">● {quedan} s</p>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 bajo:mt-0 bajo:grid-cols-1">
        <button className="boton boton-principal min-h-20 text-xl" disabled={!lista || ocupada || grabando} onClick={() => void foto()}>Tomar foto</button>
        <button className="boton min-h-20 bg-superficie text-xl" disabled={!lista || ocupada} onClick={grabar}>{grabando ? '■ Terminar video' : 'Grabar video'}</button>
      </div>
    </div>
  )
}
