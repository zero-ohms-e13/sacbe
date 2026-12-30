import { Link } from 'react-router'
import type { Aviso, Tema } from '../logica/comparar'

const marcas = { Coincide: '=', Diferente: '≠', 'Falta ver': '…', 'Sin preguntar': '…' }

/** Lo que dijo el equipo junto a lo que vimos. Muestra los números, sin juicios. */
export function DichoVisto({ temas }: { temas: Tema[] }) {
  return (
    <ul className="grid gap-x-10 md:grid-cols-2">
      {temas.map((t) => (
        <li key={t.tema} className="border-t-2 border-borde py-3" data-tema={t.tema}>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-lg font-semibold">{t.tema}</span>
            {/* "Sin preguntar" ya se lee en la línea de abajo. */}
            {t.estado !== 'Sin preguntar' && <span className={`shrink-0 text-lg ${t.estado === 'Diferente' ? 'font-semibold text-acento' : t.estado === 'Coincide' ? 'font-semibold' : 'text-suave'}`}>
              <span aria-hidden="true">{marcas[t.estado]}</span> {t.estado}
            </span>}
          </p>
          <p className="text-lg">Dijeron: {t.dicho ?? <span className="text-suave italic">Sin preguntar</span>}</p>
          <p className="text-lg">Vimos: {t.visto ?? <span className="text-suave italic">Falta ver</span>}</p>
        </li>
      ))}
    </ul>
  )
}

export function Avisos({ avisos, conFicha, propio }: { avisos: Aviso[]; conFicha: boolean; propio: number }) {
  if (!conFicha) {
    return <p className="text-lg">Llena la <Link to={`/equipos/${propio}/ficha`} className="font-semibold underline">ficha de nuestro robot</Link> para ver cómo encajan.</p>
  }
  if (avisos.length === 0) return <p className="text-lg text-suave">Sin avisos con lo que sabemos hasta ahora.</p>
  return (
    <ul className="space-y-2">
      {avisos.map((a) => (
        <li key={a.texto} className="flex gap-2 text-lg">
          <span className={`shrink-0 font-semibold ${a.bueno ? '' : 'text-acento'}`}>{a.bueno ? 'A favor:' : 'Ojo:'}</span>{a.texto}
        </li>
      ))}
    </ul>
  )
}
