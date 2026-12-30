import { expect, test } from 'vitest'
import { campos, ficha, puntuacion } from '../../src/juego/biobuzz'

test('la ficha tiene 8 grupos, 50 preguntas y 23 rápidas', () => {
  expect(ficha.grupos).toHaveLength(8)
  expect(campos).toHaveLength(50)
  expect(campos.filter((c) => c.nivel === 'rapida')).toHaveLength(23)
})

test('los ids no se repiten y mostrar_si apunta a una pregunta y opción reales', () => {
  expect(new Set(campos.map((c) => c.id)).size).toBe(campos.length)
  for (const c of campos.filter((c) => c.mostrar_si)) {
    const padre = campos.find((p) => p.id === c.mostrar_si!.campo)
    expect(padre?.opciones).toContain(c.mostrar_si!.distinto_de)
  }
})

test('la opción exclusiva existe y ningún término se explica dos veces', () => {
  for (const c of campos.filter((c) => c.exclusiva)) expect(c.opciones).toContain(c.exclusiva)
  const formas = ficha.terminos.flatMap((t) => t.formas.map((f) => f.toLowerCase()))
  expect(new Set(formas).size).toBe(formas.length)
})

test('los tiempos salen del JSON del juego', () => {
  expect(puntuacion.tiempos_s).toEqual({ auto: 30, transicion: 8, teleop: 120, flower_abre_restando: 60 })
})
