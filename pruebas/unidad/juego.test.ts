import { expect, test } from 'vitest'
import { campos, ficha, puntuacion } from '../../src/juego/biobuzz'

test('la ficha tiene 8 grupos, 46 preguntas y 22 rápidas', () => {
  expect(ficha.grupos).toHaveLength(8)
  expect(campos).toHaveLength(46)
  expect(campos.filter((c) => c.nivel === 'rapida')).toHaveLength(22)
})

test('los ids no se repiten y mostrar_si apunta a una pregunta y opción reales', () => {
  expect(new Set(campos.map((c) => c.id)).size).toBe(campos.length)
  for (const c of campos.filter((c) => c.mostrar_si)) {
    const padre = campos.find((p) => p.id === c.mostrar_si!.campo)
    expect(padre?.opciones).toContain(c.mostrar_si!.distinto_de)
  }
})

test('los tiempos salen del JSON del juego', () => {
  expect(puntuacion.tiempos_s).toEqual({ auto: 30, transicion: 8, teleop: 120, flower_abre_restando: 60 })
})
