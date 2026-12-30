import { useSyncExternalStore } from 'react'

export type Tema = 'auto' | 'claro' | 'oscuro'
const LLAVE = 'sacbe-tema'
const sistema = matchMedia('(prefers-color-scheme: dark)')
const avisos = new Set<() => void>()

const leer = (): Tema => {
  const t = localStorage.getItem(LLAVE)
  return t === 'claro' || t === 'oscuro' ? t : 'auto'
}

export function aplicarTema() {
  const t = leer()
  document.documentElement.dataset.tema = t === 'auto' ? (sistema.matches ? 'oscuro' : 'claro') : t
}

export function cambiarTema(t: Tema) {
  localStorage.setItem(LLAVE, t)
  aplicarTema()
  avisos.forEach((f) => f())
}

export const useTema = () =>
  useSyncExternalStore((f) => { avisos.add(f); return () => avisos.delete(f) }, leer)

sistema.addEventListener('change', aplicarTema)
