import { alianzaDe, columnas, esZonaDeCarga, filas, flores, puedeEmpezar } from '../juego/biobuzz/campo'

const color = { roja: 'bg-[#b3261e]', azul: 'bg-[#1f4fa3]' }

/** El campo visto desde el público. Se tocan los cuadros donde puede empezar el robot. */
export function MapaCampo({ elegidos, alTocar }: { elegidos: string[]; alTocar: (cuadro: string) => void }) {
  return (
    <div className="max-w-lg">
      <div className="mb-2 flex justify-between font-titulo text-lg font-semibold">
        <span className="flex items-center gap-2"><i className={`size-4 rounded-sm ${color.roja}`} />Alianza roja</span>
        <span className="flex items-center gap-2">Alianza azul<i className={`size-4 rounded-sm ${color.azul}`} /></span>
      </div>
      <div className="relative -mx-1 grid grid-cols-6 gap-px border-4 border-texto bg-borde sm:mx-0">
        {filas.flatMap((f) => columnas.map((c) => {
          const cuadro = `${c}${f}`
          const alianza = alianzaDe(cuadro)
          if (!puedeEmpezar(cuadro)) {
            return (
              <span key={cuadro} className="grid aspect-square place-items-center bg-fondo text-center text-base leading-none text-suave">
                {esZonaDeCarga(cuadro) && 'Carga'}
              </span>
            )
          }
          const marcado = elegidos.includes(cuadro)
          return (
            <button key={cuadro} type="button" role="checkbox" aria-checked={marcado} data-cuadro
              aria-label={`${cuadro}, alianza ${alianza}`} onClick={() => alTocar(cuadro)}
              className={`grid aspect-square touch-manipulation place-items-center font-titulo text-lg font-semibold
                ${marcado ? `${color[alianza]} text-white` : 'bg-superficie'}`}>
              {marcado ? `✓ ${cuadro}` : cuadro}
            </button>
          )
        }))}
        <span aria-hidden="true" className="bisel pointer-events-none absolute inset-[33.33%] grid place-items-center border-2 border-acento bg-crema font-titulo text-xl font-semibold text-vino">HIVE</span>
        {flores.map((p) => (
          <i key={`${p.x}`} aria-hidden="true" style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-texto bg-[#f2b71f]" />
        ))}
      </div>
      <p className="mt-2 text-center text-base text-suave">Aquí está el público. Puntos amarillos: FLOWERS. Carga: LOADING ZONE, ahí no se puede empezar.</p>
    </div>
  )
}
