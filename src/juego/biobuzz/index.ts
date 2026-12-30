// Única puerta de entrada a lo que depende de la temporada.
import fichaCruda from '../../../contexto/ficha_scouting.json'
import puntuacionCruda from '../../../contexto/biobuzz_puntuacion.json'
import { esquemaFicha, esquemaPuntuacion } from './esquemas'

export const ficha = esquemaFicha.parse(fichaCruda)
export const puntuacion = esquemaPuntuacion.parse(puntuacionCruda)
export const campos = ficha.grupos.flatMap((g) => g.campos)

export const camposPartido = ficha.observacion_partido.campos

export const temporada = '2026-2027'
/** Año con el que FTCScout nombra la temporada. */
export const temporadaApi = 2026
