import { z } from 'zod'

const mostrarSi = z.object({ campo: z.string(), distinto_de: z.string() })

export const esquemaCampo = z
  .object({
    id: z.string(),
    pregunta: z.string(),
    tipo: z.enum(['opcion', 'varias', 'numero', 'texto_largo', 'si_no']),
    nivel: z.enum(['rapida', 'completa']),
    origen: z.enum(['pedido', 'agregado']),
    opciones: z.array(z.string()).optional(),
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

export const esquemaFicha = z.object({
  version: z.string(),
  grupos: z.array(z.object({ id: z.string(), titulo: z.string(), campos: z.array(esquemaCampo) })),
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
  elementos: z.object({ pollen: z.number(), nectar_por_color: z.number(), max_controlados: z.number() }),
})

export type Campo = z.infer<typeof esquemaCampo>
export type Ficha = z.infer<typeof esquemaFicha>
