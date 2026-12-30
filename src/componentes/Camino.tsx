export type Piedra = 'llena' | 'vacia'

// La subida y bajada escalonada de una greca.
const escalon = [0, 0, 1, 1, 2, 2, 1, 1]

/** El sacbé: una piedra por cada día que falta o por cada equipo. La meta va al final. */
export function Camino({ piedras, meta, descripcion, sobreVino = false }: {
  piedras: Piedra[]
  meta?: string
  descripcion: string
  sobreVino?: boolean
}) {
  const color = {
    llena: sobreVino ? 'bg-crema border-crema' : 'bg-acento border-acento',
    vacia: sobreVino ? 'border-crema/50' : 'border-borde',
  }
  return (
    <div role="img" aria-label={descripcion} className="flex h-16 items-start gap-[3px]">
      {piedras.map((p, i) => (
        <span key={i} style={{ marginTop: escalon[i % escalon.length]! * 9, animationDelay: `${Math.min(i * 22, 700)}ms` }}
          className={`piedra h-6 max-w-9 min-w-1 flex-1 rounded-[5px] border-2 [corner-shape:bevel] ${color[p]}`} />
      ))}
      {meta && (
        <span className="bisel ml-1 grid h-12 shrink-0 place-items-center bg-crema px-3 font-titulo text-xl font-semibold text-vino">
          {meta}
        </span>
      )}
    </div>
  )
}
