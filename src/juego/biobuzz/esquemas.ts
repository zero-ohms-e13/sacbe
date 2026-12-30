import { z } from 'zod'

const mostrarSi = z.object({ campo: z.string(), distinto_de: z.string() })

export const esquemaCampo = z
  .object({
    id: z.string(),
    pregunta: z.string(),
    tipo: z.enum(['opcion', 'varias', 'numero', 'texto_largo', 'si_no', 'mapa']),
    nivel: z.enum(['rapida', 'completa']),
    origen: z.enum(['pedido', 'agregado']),
    opciones: z.array(z.string()).optional(),
    /** Opción que no se puede combinar con otras, como "Nada". */
    exclusiva: z.string().optional(),
    /** Número largo: se escribe en vez de contar con botones. */
    teclado: z.boolean().optional(),
    unidades: z.array(z.string()).optional(),
    guardar_en: z.string().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    ayuda: z.string().optional(),
    mostrar_si: mostrarSi.optional(),
  })
  .refine((c) => !['opcion', 'varias'].includes(c.tipo) || (c.opciones?.length ?? 0) > 0, {
    message: 'Una pregunta de opciones necesita opciones',
  })

/** Lo que se anota viendo un robot en un partido. */
const esquemaCampoPartido = z.object({
  id: z.string(),
  pregunta: z.string(),
  /** Nombre para los botones y resúmenes. */
  corto: z.string(),
  tipo: z.enum(['opcion', 'varias', 'numero', 'texto_largo', 'si_no']),
  opciones: z.array(z.string()).optional(),
  exclusiva: z.string().optional(),
  ayuda: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  /** Si quedó sin tocar, se pregunta al terminar. Este texto guarda 0, No o la opción exclusiva. */
  al_cerrar: z.string().optional(),
})

export const esquemaFicha = z.object({
  version: z.string(),
  grupos: z.array(z.object({ id: z.string(), titulo: z.string(), campos: z.array(esquemaCampo) })),
  terminos: z.array(z.object({ formas: z.array(z.string()).min(1), explicacion: z.string() })),
  observacion_partido: z.object({ campos: z.array(esquemaCampoPartido) }),
})

export const esquemaPuntuacion = z.object({
  juego: z.string(),
  temporada: z.string(),
  tiempos_s: z.object({
    auto: z.number(),
    transicion: z.number(),
    teleop: z.number(),
    flower_abre_restando: z.number(),
  }),
  puntos: z.object({ teleop: z.object({ tip: z.number() }) }),
  elementos: z.object({ pollen: z.number(), nectar_por_color: z.number(), max_controlados: z.number() }),
})

export type Campo = z.infer<typeof esquemaCampo>
export type CampoPartido = z.infer<typeof esquemaCampoPartido>
export type Termino = z.infer<typeof esquemaFicha>['terminos'][number]
export type Ficha = z.infer<typeof esquemaFicha>
