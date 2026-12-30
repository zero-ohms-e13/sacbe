// Única puerta de entrada a lo que depende de la temporada.
import fichaCruda from '../../../contexto/ficha_scouting.json'
import puntuacionCruda from '../../../contexto/biobuzz_puntuacion.json'
import { esquemaFicha, esquemaPuntuacion } from './esquemas'

export const ficha = esquemaFicha.parse(fichaCruda)
export const puntuacion = esquemaPuntuacion.parse(puntuacionCruda)
export const campos = ficha.grupos.flatMap((g) => g.campos)

/** Eventos con los que arranca la app. `clave` da el mismo id en todos los dispositivos del equipo. */
export const eventosIniciales = [
  { clave: 'ensayo-2027-01', nombre: 'Ensayo', inicio: '2027-01-09', fin: '2027-01-10', sede: null },
  {
    clave: 'regional-yucatan-2027',
    nombre: 'Regional Yucatán',
    inicio: '2027-01-15',
    fin: '2027-01-16',
    sede: 'Tecmilenio Mérida',
  },
] as const
export const temporada = '2026-2027'
