# Sacbé

App de scouting y directorio de equipos de FTC, hecha por Zero-Ohms Robotics (FTC 39538). Funciona sin internet y se instala como app en Android.

**Estado:** Fase 1 terminada y probada por el coach. Sirve para armar la lista de equipos del evento, llenar la ficha de cada robot, tomar fotos y videos, guardar puntajes, observar partidos con cronómetro, comparar equipos, ordenar la lista de alianzas, juntar los datos de varios dispositivos y hacer respaldos, todo sin internet. El directorio público es de la Fase 2.

**Dirección:** https://sacbeftc.vercel.app

El plan completo está en [PLAN.md](PLAN.md).

## Instalar en la computadora

Necesitas Node 22 o más nuevo.

```
npm install
npm run dev
```

## Probar

```
npm test
npm run test:e2e
```

La primera prueba los cálculos y los datos. La segunda abre la app compilada en un navegador, también sin conexión. Antes de la primera vez: `npx playwright install chromium`.

## Ver el directorio (muestra)

`npm run dev` y abre `/directorio`. Trae equipos inventados y los formularios no mandan nada. En `/admin` se aprueban o rechazan las solicitudes; todo vuelve a empezar al recargar.

Para usar la base de Supabase en vez de la muestra, crea `.env.development.local` (no se sube) con `VITE_SUPABASE_URL` y `VITE_SUPABASE_LLAVE`, la llave **publicable**. La secreta no se usa aquí.

- Cambios a la base: una migración nueva en `supabase/migrations/`, y después `supabase/pruebas/permisos.sql` en el editor SQL.
- Cambios a los formularios (`src/directorio/esquema.ts` o `recibir.ts`): `node herramientas/funcion.mjs` y volver a subir `supabase/functions/solicitud/index.ts`. No va en la versión publicada: `npm run build` lo deja fuera.

## Actualizar los equipos y regionales

```
node herramientas/catalogo.mjs
```

Descarga de FTCScout los equipos y eventos del mundo, un archivo por país en `public/catalogo/`. México viene siempre con la app; los demás países se guardan la primera vez que se eligen. Conviene hacerlo antes de cada evento.

## Publicar

Vercel publica la rama `master` cada vez que se sube código. La dirección debe quedarse fija: **si cambia, la app instalada empieza vacía** y hay que pasar los datos con un respaldo.

## Poner la app en la tableta

1. Activa la fecha y hora automáticas en los ajustes de Android.
2. Abre la dirección de la app en Chrome, con internet.
3. Menú ⋮ → **Agregar a la pantalla principal** → **Instalar**.
4. Ábrela desde el ícono y elige tu equipo.
5. Pon modo avión, ciérrala y ábrela otra vez. Todo debe seguir ahí.

Cuando hay una versión nueva, la app avisa y tú decides cuándo actualizar.

## Modos y PIN

- **Coach** ve todo. **Scout** solo captura; sus datos se guardan como "Scout 1", nunca con nombres.
- El PIN de 4 números evita miradas en un dispositivo compartido. **No es seguridad fuerte** y no cifra los datos.
- Si se olvida, se borran solo las estrellas, notas y alianzas del coach. El scouting se queda.

## Antes del evento

1. Con internet, abre la app en cada dispositivo, instálala y acepta la versión nueva si avisa.
2. Agrega el regional y sus equipos en un dispositivo. En **Más → Pasar datos**, manda la **Lista para scouts** a los demás, con códigos QR o con el archivo.
3. En cada tableta, pon modo Scout con un número distinto. El PIN lo sabe solo el coach.
4. Llena la ficha de nuestro robot.
5. Imprime varias fichas en blanco.
6. Practica en **Ensayo**: no se mezcla con el regional.

### Prueba de los 3 minutos

Dale la tableta a alguien que nunca la haya usado y dile solo: "Llena la ficha de este robot". Toma el tiempo desde que toca **Llenar ficha** hasta que contesta la última pregunta, sin ayudarle. La meta es 3 minutos o menos. Anota en qué pregunta se detuvo.

## Observar un partido

1. En **Partidos**, agrega el partido y toca el número del robot. Cada scout sigue a **un solo robot**.
2. Toca **Empezar** cuando arranque. El tablero cambia solo de AUTO a TeleOp y avisa cuando se abre la FLOWER.
3. Cada vez que lance, toca cuántas entraron. Eso cuenta 1 ciclo y 4 lanzadas; si lanzó menos, corrígelo ahí mismo. **Deshacer** quita el último toque.
4. Al terminar, contesta lo que quedó sin tocar. "No lo vi" no cuenta en el promedio; "Ninguno" cuenta como 0.

Los promedios salen en el perfil del equipo y dicen en cuántos partidos se basan. Un partido sin terminar no cuenta. Si dos scouts vieron al mismo robot, cuenta una sola observación y el coach puede cambiar cuál.

## Comparar y elegir aliado

Solo se ve en modo Coach, desde **Inicio**.

1. **Comparar equipos:** tabla con filtros. Se ordena por un dato o por un tema de estrellas a la vez. "Ver lado a lado" junta hasta 3 equipos con nuestro robot.
2. En el perfil de cada equipo: lo dicho contra lo visto, avisos con nuestro robot, estrellas, etiquetas y notas.
3. **Lista de alianzas:** se ordena arrastrando ≡ o con Subir y Bajar. Se marca quién ya fue elegido o rechazó.
4. **Hojas para imprimir:** la lista de alianzas, y la ficha en blanco (en **Más**), que por atrás tiene espacio para 6 partidos.

Para que salgan los avisos hay que llenar la ficha de nuestro robot.

## Pasar datos y respaldar

En **Más → Pasar datos** hay dos formas, y las dos sirven sin internet.

**Con códigos QR**, si están juntos: un dispositivo toca **Mostrar códigos QR** y el otro **Leer códigos QR**. Los códigos cambian solos; hay que apuntar hasta que el contador llegue al total. Llevan fichas, puntajes, partidos y contactos, pero no fotos, videos ni logos. Sirven para enviar al coach y para la lista de scouts, también en una tableta nueva.

**Con un archivo**, que queda en Descargas y se manda con Quick Share, cable o memoria:

| Archivo | Quién | Qué lleva |
|---|---|---|
| Enviar al coach | Scout | Lo capturado, con fotos y, si quieres, videos |
| Lista para scouts | Coach | Equipos y partidos. También sirve para empezar en una tableta nueva |
| Respaldo completo | Coach | Todo, con las notas del coach. Se puede abrir en un dispositivo nuevo |
| Hoja para Excel | Coach | Un renglón por equipo. No es respaldo |

- Recibir un archivo nunca borra: un vacío no quita un dato. Si dos respuestas chocan, queda la más reciente y la otra se ve en el perfil del equipo.
- Recibir dos veces el mismo archivo no cambia nada.
- Un archivo de otro equipo se rechaza.
- **Haz un respaldo al final de cada día del evento** y guárdalo fuera de la tableta. El archivo no lleva contraseña: cuídalo.

## Traer equipos de un archivo

Un CSV con las columnas `numero,nombre,escuela,ciudad`. Acepta comas o punto y coma, y los acentos de Excel.

## Privacidad

- El scouting es de cada equipo y nunca aparece en la parte pública.
- No se guardan nombres, teléfonos ni fotos de alumnos.
- Este repositorio es público. No subas datos reales, respaldos (`.sacbe`), `.csv` ni archivos `.env`.
- Los datos de prueba usan equipos inventados, del 90001 en adelante.

## Créditos

Los datos de equipos y eventos vienen de [FTCScout](https://ftcscout.org) y de la [FTC Events API](https://ftc-events.firstinspires.org/services/API), y se usan sin fines de lucro. FIRST® and FIRST® Tech Challenge are registered trademarks of FIRST® (www.firstinspires.org) which is not overseeing, involved with, or responsible for this activity, product, or service.

## Carpetas

| Carpeta | Qué hay |
|---|---|
| `contexto/` | Ficha, puntuación, reglas y esquema de la base de datos |
| `src/juego/biobuzz/` | Todo lo que cambia con la temporada |
| `src/datos/` | Base de datos en el dispositivo |
| `src/intercambio/` | Archivo `.sacbe`, respaldo y hoja de Excel |
| `src/logica/` | Cálculos, sin pantalla |
| `src/componentes/`, `src/pantallas/` | Lo que se ve |
| `pruebas/` | Pruebas automáticas |
