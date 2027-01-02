import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { AvisoVersion } from './componentes/AvisoVersion'
import { ProveedorGlobo } from './componentes/Globo'
import { Marco } from './componentes/Marco'
import { bd } from './datos/bd'
import { AgregarEquipos } from './pantallas/AgregarEquipos'
import { AgregarEvento } from './pantallas/AgregarEvento'
import { Alianzas } from './pantallas/Alianzas'
import { Bienvenida } from './pantallas/Bienvenida'
import { Camara } from './pantallas/Camara'
import { Comparar, LadoALado } from './pantallas/Comparar'
import { Equipos } from './pantallas/Equipos'
import { Ficha } from './pantallas/Ficha'
import { ImprimirAlianzas, ImprimirFicha } from './pantallas/Imprimir'
import { Inicio } from './pantallas/Inicio'
import { Mas } from './pantallas/Mas'
import { Partidos } from './pantallas/Partidos'
import { PasarDatos } from './pantallas/PasarDatos'
import { PerfilEquipo } from './pantallas/PerfilEquipo'
import { Tablero } from './pantallas/Tablero'

/** El directorio y las cuentas todavía se prueban: no se incluyen al compilar para publicar. */
const Directorio = import.meta.env.MODE === 'production' ? null : lazy(() => import('./directorio/Directorio'))
const Entrada = import.meta.env.MODE === 'production' ? null : lazy(() => import('./directorio/Entrada'))

export function App() {
  const { pathname } = useLocation()
  // undefined = todavía leyendo; null = dispositivo nuevo
  const ajustes = useLiveQuery(async () => (await bd.ajustes.get('este')) ?? null)
  if (Directorio && /^\/(directorio|admin)(\/|$)/.test(pathname)) return <Suspense><Directorio /></Suspense>
  if (ajustes === undefined) return null

  return (
    <>
      <AvisoVersion />
      {ajustes === null ? (
        Entrada ? <Suspense><Entrada /></Suspense> : <Bienvenida />
      ) : (
        <ProveedorGlobo><Routes>
          <Route path="partidos/:id/:numero" element={<Tablero ajustes={ajustes} />} />
          <Route path="imprimir/ficha" element={<ImprimirFicha />} />
          {ajustes.modo === 'coach' && <Route path="imprimir/alianzas" element={<ImprimirAlianzas ajustes={ajustes} />} />}
          <Route element={<Marco />}>
            {/* Un scout que abra estas direcciones regresa al inicio. */}
            {ajustes.modo === 'coach' && (
              <>
                <Route path="comparar" element={<Comparar ajustes={ajustes} />} />
                <Route path="comparar/lado" element={<LadoALado ajustes={ajustes} />} />
                <Route path="alianzas" element={<Alianzas ajustes={ajustes} />} />
              </>
            )}
            <Route index element={<Inicio ajustes={ajustes} />} />
            <Route path="equipos" element={<Equipos ajustes={ajustes} />} />
            <Route path="equipos/agregar" element={<AgregarEquipos ajustes={ajustes} />} />
            <Route path="equipos/:numero" element={<PerfilEquipo ajustes={ajustes} />} />
            <Route path="equipos/:numero/ficha" element={<Ficha ajustes={ajustes} />} />
            <Route path="eventos/agregar" element={<AgregarEvento ajustes={ajustes} />} />
            <Route path="camara" element={<Camara ajustes={ajustes} />} />
            <Route path="partidos" element={<Partidos ajustes={ajustes} />} />
            <Route path="datos" element={<PasarDatos key={ajustes.modo} ajustes={ajustes} />} />
            <Route path="mas" element={<Mas ajustes={ajustes} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes></ProveedorGlobo>
      )}
    </>
  )
}
