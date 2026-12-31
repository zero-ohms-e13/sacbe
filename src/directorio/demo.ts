// Equipos inventados para revisar las pantallas. Ninguno existe y las direcciones terminan en .example.
import type { Consejo, Directorio, EquipoPublico } from './esquema'

const logo = (letras: string, fondo: string, forma: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${forma}" fill="${fondo}"/><text x="50" y="62" font-family="sans-serif" font-weight="700" font-size="34" text-anchor="middle" fill="#fff">${letras}</text></svg>`)}`
const HEXAGONO = 'M50 4 92 27v46L50 96 8 73V27z'
const CIRCULO = 'M50 4a46 46 0 1 0 .1 0z'
const ESCUDO = 'M10 8h80v44c0 24-20 36-40 44C30 88 10 76 10 52z'

type Corto = Pick<EquipoPublico, 'numero' | 'nombre'> & Partial<EquipoPublico>
const equipo = (e: Corto): EquipoPublico => ({
  escuela: null, ciudad: null, estado: null, pais: 'México', anio_rookie: null, descripcion: null, logo: null, acepta_mentoria: false,
  contactos: [{ tipo: 'web', valor: `https://equipo${e.numero}.example` }], ...e,
})
const correo = (n: number) => ({ tipo: 'correo' as const, valor: `equipo${n}@equipo.example` })
const web = (n: number) => ({ tipo: 'web' as const, valor: `https://equipo${n}.example` })

const equipos = [
  { numero: 90001, nombre: 'Engranes del Cenote', escuela: 'Preparatoria Inventada Uno', ciudad: 'Mérida', estado: 'Yucatán', anio_rookie: 2021, acepta_mentoria: true, logo: logo('EC', '#0b6e6e', HEXAGONO),
    descripcion: 'Empezamos con un robot de cajón y un solo destornillador. Nos gusta ayudar a equipos en su primera temporada, sobre todo con el portafolio y con cómo repartir el trabajo.', contactos: [correo(90001), web(90001)] },
  { numero: 90002, nombre: 'Voltaje Maya', ciudad: 'Valladolid', estado: 'Yucatán', anio_rookie: 2024, acepta_mentoria: true, logo: logo('VM', '#a33c00', CIRCULO),
    descripcion: 'Somos de una ciudad chica y conseguimos casi todo con patrocinios locales. Pregúntanos cómo.', contactos: [correo(90002)] },
  { numero: 90003, nombre: 'Tuerca y Media', escuela: 'Bachillerato Inventado del Sureste', ciudad: 'Cancún', estado: 'Quintana Roo', anio_rookie: 2025 },
  { numero: 90004, nombre: 'Circuito Norte', ciudad: 'Monterrey', estado: 'Nuevo León', anio_rookie: 2017, acepta_mentoria: true, logo: logo('CN', '#1f3f8f', ESCUDO),
    descripcion: 'Programamos en Java desde hace varias temporadas. Compartimos ejemplos de autónomos sencillos y revisamos código con gusto.', contactos: [correo(90004), web(90004)] },
  { numero: 90005, nombre: 'Los de la Broca', ciudad: 'Guadalajara', estado: 'Jalisco', anio_rookie: 2022, logo: logo('LB', '#5a2d82', HEXAGONO) },
  { numero: 90006, nombre: 'Pixel y Palanca', escuela: 'Secundaria Inventada 12', ciudad: 'Puebla', estado: 'Puebla', anio_rookie: 2023, acepta_mentoria: true, descripcion: 'Diseñamos todo en CAD antes de cortar.', contactos: [correo(90006)] },
  { numero: 90007, nombre: 'Robótica Comunitaria de la Sierra Norte que Ganó Nombre Largo', ciudad: 'Zacatlán', estado: 'Puebla', anio_rookie: 2025 },
  { numero: 90008, nombre: 'Doble Cero', ciudad: 'Hermosillo', estado: 'Sonora', anio_rookie: 2019, logo: logo('00', '#333333', CIRCULO) },
  { numero: 90101, nombre: 'Bolt Pretenders', ciudad: 'Austin', estado: 'Texas', pais: 'Estados Unidos', anio_rookie: 2014, acepta_mentoria: true, logo: logo('BP', '#0a5c2b', ESCUDO),
    descripcion: 'We answer questions in English and Spanish.', contactos: [correo(90101), web(90101)] },
  { numero: 90102, nombre: 'Imaginary Gears', ciudad: 'San Diego', estado: 'California', pais: 'Estados Unidos', anio_rookie: 2020 },
  { numero: 90201, nombre: 'Robotii Inventați', ciudad: 'Cluj-Napoca', estado: 'Cluj', pais: 'Rumania', anio_rookie: 2018, acepta_mentoria: true, logo: logo('RI', '#12507a', HEXAGONO), contactos: [correo(90201)] },
].map(equipo)

const consejos: Consejo[] = [
  { id: '1', numero: 90001, tema: 'iniciar_temporada', titulo: 'Lean el manual en voz alta', texto: 'El primer sábado leímos el manual entre todos, una sección por persona. Cada quien explicó su parte con sus palabras.\n\nAsí nadie llegó al taller con dudas de reglas, y salieron tres ideas de robot distintas.' },
  { id: '2', numero: 90001, tema: 'portafolio', titulo: 'Escriban el portafolio desde la primera semana', texto: 'Guarden una foto y dos renglones de cada junta. En diciembre solo tuvimos que escoger, no que acordarnos.' },
  { id: '3', numero: 90002, tema: 'patrocinios', titulo: 'Pidan algo concreto', texto: 'En vez de pedir "apoyo", pedimos un perfil de aluminio de 3 metros. Dijeron que sí cuatro negocios de siete.' },
  { id: '4', numero: 90004, tema: 'programacion', titulo: 'Primero un autónomo que se mueva y se detenga', texto: 'Un autónomo corto que siempre funciona ayuda más que uno largo que falla. Agreguen un paso cuando el anterior salga diez veces seguidas.' },
  { id: '5', numero: 90006, tema: 'mecanica', titulo: 'Dejen espacio para la mano', texto: 'Si no cabe una mano para apretar el tornillo, ese tornillo se va a aflojar en la competencia. Lo revisamos en el CAD antes de cortar.' },
  { id: '6', numero: 90101, tema: 'outreach', titulo: 'Inviten antes de tener el robot listo', texto: 'La gente se interesa más cuando ve el robot a medias y puede preguntar cómo va a funcionar.' },
]

export const demo: Directorio = { equipos, consejos }
