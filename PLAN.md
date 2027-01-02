# Plan de Sacbé

Estado: **aprobado por el coach el 30 de diciembre de 2026**. **Fase 1 cerrada el 30 de diciembre de 2026** (versión 1.1.0, https://sacbeftc.vercel.app): el coach la probó y reportó que todo salió bien. La Fase 2 empezó por la base de datos, en la rama `fase-2`.

Este plan cubre la Fase 1 (scouting sin internet). Las Fases 2 y 3 solo aparecen donde una decisión de hoy las afecta.

## 0. Para quién es (acordado el 30 de diciembre)

Sacbé es para **cualquier equipo**, no solo para Zero-Ohms. Ningún número de equipo va fijo en el código.

| Información | Quién la llena | Quién la ve |
|---|---|---|
| **Directorio**: equipo, logo, contactos, redes y consejos | Cada equipo, con aprobación | **Público**, sin cuenta |
| **Perfil del robot**: la misma ficha, sobre su propio robot | Cada equipo, si quiere | Equipos con cuenta, solo si su dueño lo comparte (D14) |
| **Scouting**: lo que un equipo anota de otros | Ese equipo | Solo ese equipo |
| **Valoraciones y alianzas** | El coach | Solo ese coach |

- La app sabe de qué equipo eres. Tu equipo no aparece en tu panel de scouting ni en tu lista de alianzas: aparece como "Nuestro robot".
- En un equipo ajeno se ven lado a lado, sin mezclarse: **lo que nos dijeron**, **lo que pusieron en su perfil** y **lo que vimos**.
- El perfil lo publica su dueño, así que no rompe la regla principal. Si no coincide con nuestro scouting, esa diferencia solo la vemos nosotros.

**En la Fase 1** no hay cuentas, porque funciona sin internet. Al instalar pregunta "¿De qué equipo eres?" y guarda la ficha de tu robot. Los archivos `.sacbe` llevan el equipo que los creó y no se fusionan con los de otro.

**En la Fase 2** llegan las cuentas: un administrador aprueba al equipo y a su coach, y el coach crea las de sus scouts. Ahí se comparten los perfiles entre equipos.

## 1. Lo que necesito que decidas

Cada duda trae mi propuesta. Si contestas "OK a todo", sigo con las propuestas.

### Cambian la ficha o los datos

**D1. Falta la posición de arranque** (acordado: mapa). `auto_lados` guarda con qué **color** de alianza funciona el autónomo, y dos aliados siempre son del mismo color. Lo que choca es el lugar en el campo.
- El manual (G304) no les pone nombre a las posiciones. Pide estar en el lado de tu alianza (columnas A, B, C en rojo; D, E, F en azul) y tocar la pared, sin estar en la LOADING ZONE ni tocar una FLOWER.
- Propuesta: la pregunta `auto_posiciones` (rápida) se contesta **tocando los cuadros en un mapa del campo**. Sirve igual para todos los equipos y nadie tiene que aprenderse nombres.
- El aviso sale cuando los dos solo pueden arrancar en el mismo cuadro del mismo color.
- Dibujado con las figuras 9-2, 9-5 y 11-1 del manual TU15: 9 cuadros por alianza. A5 y F2 quedan fuera porque son la LOADING ZONE.

**D2. Falta saber qué hay entre el motor y la llanta.** Los engranes o poleas cambian la velocidad, y la ficha no lo pregunta. Se pregunta sin usar la palabra "reducción", en detalle:
- `chasis_transmision`: "¿Cómo se conecta el motor a la llanta?" → Directo / Con engranes, cadena o banda.
- Si no es directo: "¿Cuántos dientes tiene la pieza del lado del motor?" (`dientes_motor`) y "¿Cuántos tiene la del lado de la llanta?" (`dientes_llanta`).
- La app hace la cuenta: dientes de la llanta ÷ dientes del motor. Ejemplo: 20 en el motor y 40 en la llanta da 2, y la llanta gira a la mitad de velocidad.
- Ayuda junto a las RPM: "Es el número que viene en la etiqueta del motor".
- Si no lo saben, se deja vacío y no se calcula. El resultado se muestra como "velocidad teórica" y no se guarda en `chasis_velocidad`, para no confundirlo con lo que dijo el equipo.
- Con D1 y D2 la ficha pasa de 46 a 50 preguntas (23 rápidas) y su versión sube a `v2`.

**D3. En el partido no hay preguntas: hay un tablero de botones** (acordado), parecido al que usan los árbitros. Cada scout sigue a **un robot**.
- **Antes:** eliges partido y robot. Un botón grande arranca el cronómetro.
- **AUTO:** botones de LEAVE y PARK, y las tandas lanzadas.
- **TeleOp:** después de cada tanda tocas cuántas pelotas entraron: **0, 1, 2, 3 o 4**. Ese toque suma 1 ciclo, las lanzadas y las que entraron. La app supone que lanzó 4; si lanzó menos, se cambia ahí mismo.
- **Últimos 60 s:** aparecen los botones de FLOWER. GARDEN y PARK quedan para el final.
- **Siempre a la vista:** deshacer, "Se detuvo / Se atoró" y los contadores con + y − para corregir.
- **Al terminar:** una pantalla corta con lo que no urge: cómo le fue en AUTO, defensa, faltas, manejo, notas y la confirmación de ceros (D8).
- **Fotos y videos del partido:** se toman con la app o se suben de la galería, y quedan ligados al partido y al robot. Quien cuenta no alcanza a grabar, así que conviene que grabe otra persona o subirlos después. Los videos son de hasta 30 s; uno más largo se guarda como enlace.
- Cada botón necesita un nombre corto, y el JSON no los trae. Los agrego ahí mismo y tú los revisas.

**D4. Preguntas de autónomo a quien no tiene** (acordado). Si contestan "No" en `tiene_auto`, la ficha sigue preguntando acciones, lados y qué tan fácil lo adaptan.
- Propuesta: agregar `mostrar_si` a esas preguntas (y a las de D1 y `auto_adaptar_detalle`). Ahorra tiempo para la meta de 3 minutos.
- Una pregunta con `mostrar_si` aparece solo cuando ya se contestó la anterior. Si se oculta, su dato no se borra.

**D5. Máximo de servos: resuelto.** La regla R503 permite 8 motores y 8 servos, como dice la ficha. Mi duda era equivocada y no cambia nada.

**D15. Términos técnicos con globo de explicación** (acordado).
- Hay **una sola pregunta para todos**, en palabras sencillas y con el término técnico cuando exista. Así las respuestas de todos se pueden comparar.
- El término sale con subrayado punteado. Al **tocarlo o dejarlo presionado** se abre un globo con la explicación en palabras simples y un ejemplo. En computadora también se abre al pasar el mouse.
- Si el término está dentro de un botón de respuesta, un toque elige la respuesta y **dejar presionado** abre el globo. Junto al botón hay también un "?" para quien no lo descubra.
- El globo se cierra al tocar fuera, no tapa la pregunta y funciona sin internet.
- Al instalar se pregunta "¿Es su primera temporada?". Si dicen que sí, la primera ficha enseña cómo abrir los globos.
- Términos por explicar: custom, mecanum, tank, X-drive, swerve, H-drive, RPM, intake, transfer, flywheel, hood, torreta, auto-aim, field-centric, macro, odometría, AprilTags, IMU y encoder.
- Las explicaciones van en el JSON de la ficha. Tú las revisas con alguien nuevo del equipo.

### Cambian cómo se calcula

**D6. Dicho contra visto** (acordado). Un equipo puede decir algo que en la cancha no pasa, por optimismo, porque lo cambió o porque ese día falló. La app compara y muestra los números; no opina.

| Tema | Lo que dijeron | Lo que vimos |
|---|---|---|
| Ciclos | `ciclos_partido` | Promedio de AUTO + TeleOp, y cada uno por separado |
| Autónomo | "Sí, confiable" | En cuántos partidos salió completo |
| LEAVE y PARK en AUTO | `auto_acciones` | En cuántos partidos lo hizo |
| FLOWER | "Sí, funciona" | En cuántos partidos metió algo |
| PARK al final | "Siempre" | En cuántos partidos lo hizo |
| Fallas | "Ninguno" falla | En cuántos partidos falló |
| Puntaje | Máximo que dijeron | Máximo visto u oficial, solo si los dos son con aliado y sin fouls |

- Cada tema muestra uno de tres estados: **Coincide**, **Diferente** o **Falta ver**. Con menos de 2 partidos vistos siempre dice "Falta ver".
- En ciclos se marca "Diferente" desde 2 ciclos de distancia, hacia arriba o hacia abajo.
- Siempre lleva los números: "Dijeron 8 ciclos · vimos 4 en promedio · 3 partidos".
- No verlo no significa que no puedan: en FLOWER dice "No la usó en 3 partidos", nunca "No funciona".
- Para elegir aliado se puede ordenar por lo visto. Lo que solo es dicho se marca "Solo dicho".
- Solo lo ve el coach, y nunca se usan palabras como "mintieron".

**D7. Dos scouts ven el mismo robot en el mismo partido** (acordado). Se guardan las dos observaciones y **una es la principal**, la única que entra a los promedios. Así el partido cuenta una vez.
- La principal es la **más completa** (más datos contestados). Si empatan, la más reciente.
- La otra queda disponible con su autor: "2 observaciones · principal: Scout 1". El coach puede cambiar cuál es la principal, y su elección se respeta aunque lleguen más datos.
- Si los números de las dos son distintos, se ven lado a lado. No se suman ni se promedian.
- Esto es **dentro de la cuenta de cada equipo**: sus scouts comparten observaciones, y nunca se juntan con las de otro equipo.

**D8. Cero contra "no lo conté"** (acordado). Si el robot no hizo ciclos y el scout no toca nada, un vacío inflaría el promedio.
- Al tocar **Terminar partido** sale la lista de lo que quedó sin tocar. En cada cosa se elige **"Ninguno"** (guarda 0) o **"No lo vi"** (queda vacío y no cuenta en el promedio).
- Un botón **"Todo lo demás: ninguno"** contesta la lista de un toque.
- Las fallas también tienen "Ninguna".
- Si se cierra sin contestar, queda vacío y el partido se marca "Sin terminar". Nunca se pone 0 solo.
- Un equipo que no se presentó no entra al promedio de ciclos; se muestra aparte.

**D9. Máximos con aliado** (acordado). Un partido oficial siempre es con aliado, pero no es práctica.
- Propuesta: "con aliado" junta `practica_con_aliado` y `partido_oficial`, y dice de cuál salió el número. Los orígenes (dicho, visto, oficial) nunca se mezclan.
- Los máximos de AUTO y TeleOp dicen "de la alianza" cuando el puntaje fue con aliado.
- Si solo hay puntaje con fouls, la comparación muestra "Sin dato sin fouls". No lo sustituye.

**D10. Estrellas y etiquetas** (acordado). Los datos dicen qué pasó; las **estrellas** son el criterio del coach; las **etiquetas** dicen qué hace bien, qué falta hacer y qué ya se habló.

**Estrellas, cinco temas.** Cada uno tiene escrito qué significa, para calificar igual al primer equipo que al último. 2 y 4 son puntos intermedios.

| Tema | 1 estrella | 3 estrellas | 5 estrellas | Datos que salen al lado |
|---|---|---|---|---|
| **Anotación** | Casi no anota | Anota en casi todos sus partidos | De los que más anotan en el evento | Ciclos, puntería, FLOWER |
| **Autónomo** | No tiene o no se mueve | Hace algo útil la mayoría de las veces | Casi siempre completo y se adapta al nuestro | % completos, facilidad para adaptarlo |
| **Confiabilidad** | Se detuvo en varios partidos | Tiene fallas chicas y sigue jugando | No le hemos visto fallas | Partidos con falla, refacciones |
| **Manejo** | Le cuesta moverse o recoger | Se mueve bien si nadie estorba | Fluido, aun con tráfico o defensa | Promedio de `manejo` que pusieron los scouts |
| **Encaje con nosotros** | Hacemos lo mismo y nos estorbaríamos | Funciona con algunos ajustes | Cubre lo que nos falta y no nos estorba | Avisos de compatibilidad |

- Sin tocar dice **"Sin calificar"**; no es 0 ni 1.
- La app no pone estrellas sola. Con menos de 2 partidos vistos avisa "Con poca información".
- No hay promedio general. La lista se puede ordenar por un tema a la vez.

**Etiquetas, lista fija de 12:**

| Grupo | Etiquetas |
|---|---|
| Qué hace bien | Fuerte en HIVE · Fuerte en FLOWER · Buena defensa · Va mejorando |
| Por hacer | Volver a ver · Hablar con ellos · Probar autónomos juntos |
| Para la selección | Ya hablamos · Autónomos compatibles · Le interesa aliarse · Puede ser líder de alianza · Revisar antes de elegir |

- Las de "Por hacer" forman una lista de pendientes en el Inicio del coach. Al marcar "Ya hablamos" se quita "Hablar con ellos", y "Autónomos compatibles" quita "Probar autónomos juntos".
- No se pueden inventar etiquetas, para que ninguna sea burlona. Lo demás va en las notas.
- "Buen aliado" y "Confiable" salieron de la lista porque repetían las estrellas.
- Todo se define en un JSON dentro de `juego/biobuzz/`, para cambiarlo de temporada.

### Cuentas y publicación

**D14. Compartir nuestro robot** (acordado; llega en la Fase 2).
- Cada equipo decide si comparte **la información de su propio robot**. El botón "Compartir con otros equipos" empieza apagado y se puede apagar cuando quieran.
- Lo ven los equipos con cuenta aprobada. No sale en el directorio público.
- **El scouting es personal de cada equipo y no tiene botón para compartirse.** Nadie sabe quién lo observó ni qué anotó.
- Antes de compartir se ve una vista previa de lo que verán los demás. Las notas y los problemas de mecanismos se quedan fuera, salvo que el equipo los incluya.

**D11. Repositorio** (listo). https://github.com/zero-ohms-e13/sacbe, público y vacío, creado el 30 de diciembre.
- No se suben `MEGAPROMPT.md` (nombra proyectos de una cuenta personal) ni `contexto/equipo_y_evento.md` (describe nuestro robot). El resto de `contexto/` sí.

**D12. Hosting** (acordado). **Vercel**, con cuenta del equipo.
- En GitHub Pages, todos los proyectos de la organización comparten el mismo almacenamiento del navegador.
- La dirección debe quedar fija antes de capturar datos reales. Si cambia, la app instalada empieza vacía y hay que pasar los datos con un respaldo.

**D13. PIN olvidado** (acordado). Sin internet no hay cómo recuperarlo.
- Propuesta: "Olvidé mi PIN" borra solo estrellas, etiquetas, notas del coach y lista de alianzas, después de escribir BORRAR. El scouting se conserva. Un respaldo recupera lo demás.

## 2. Riesgos que quiero probar primero

| Riesgo | Qué haré |
|---|---|
| Chrome en Android probablemente no deja **compartir** un archivo `.sacbe` directo desde la app. | El archivo se guarda en Descargas y se manda con Quick Share o cable. Se prueba en la tableta con la primera parte. |
| La cámara o el video fallan en la tableta. | Se prueban en la segunda parte. Si fallan, se empaca con Capacitor; en esta PC solo encontré Java 8, así que habría que instalar herramientas. |
| La hora de una tableta está mal y gana el dato equivocado. | Al importar, aviso si el archivo trae horas del futuro. En el README: activar la hora automática. |
| Android borra los datos. | `storage.persist()`, espacio usado a la vista y recordatorio de respaldo. |
| La app se actualiza a media competencia. | Nunca se actualiza sola: aparece "Hay una versión nueva" y decides cuándo. |
| Sale otro Team Update antes del regional. | El material llega hasta TU15 (24 de diciembre). Hay que revisar el manual el 12 de enero. |

Sobre los 3 minutos: hay 4 preguntas rápidas de texto libre (`auto_descripcion`, `estrategia`, `problemas_mecanismos`, `notas`). Son lo más lento. Si en la prueba no se logra, te propongo cuáles pasar a detalle.

## 3. Estructura

```
contexto/                 material original (fuente de verdad)
src/
  juego/biobuzz/          lee los JSON; reglas propias del juego y avisos
  datos/                  Dexie: tablas con los nombres de esquema.sql
  logica/                 funciones puras: fusión, máximos, promedios, velocidad
  intercambio/            .sacbe, QR, CSV, respaldo
  componentes/            botones, contadores, campos generados
  pantallas/              inicio, equipos, camara, partidos, mas, coach
pruebas/                  Vitest (lógica) y Playwright (recorridos y sin conexión)
```

- `logica/` no conoce la pantalla ni la base de datos. Ahí van las pruebas del criterio 6.
- Los componentes no llevan preguntas ni números del juego: todo sale de `juego/biobuzz/`.
- Librerías además de las que pediste: `fflate` (zip), `@fontsource` (tipografías sin internet) y, solo si llegamos a los QR, una para crearlos y otra para leerlos.

## 4. Datos

Mismas tablas y columnas que `esquema.sql`. Lo que agrego en el dispositivo:

| Agregado | Por qué |
|---|---|
| `blob` en `medios` y `logo_blob` en `equipos` | La foto, el video y el logo viven en el dispositivo. |
| `horas`, `historial`, `autor`, `dispositivo` y `actualizado_at` donde el esquema no los trae | La fusión campo por campo los necesita. Hoy solo `fichas` los tiene completos. |
| Tabla `borrados` | Sin ella, un registro borrado regresa al importar un archivo viejo. |
| Llaves como `chasis_tipo_otro` dentro de `datos` | Guardan el texto de "Otro" sin cambiar la opción elegida. |

**Dos eventos con `id` fijo**, iguales en todos los dispositivos del equipo: "Ensayo" y el regional que se elige al instalar. Así lo del ensayo no se mezcla con lo real.

**Nuestro equipo** es el que se elige al instalar. Tiene ficha, pero no cuenta como pendiente ni aparece en la lista de alianzas.

### Reglas de fusión

1. Se empareja por llave natural y se corrigen las referencias: equipo por número; ficha por equipo y evento; partido por evento, tipo y número; observación por partido, equipo y dispositivo. Puntajes y medios van por `id`.
2. Campo por campo gana la hora más reciente; el otro valor queda en `historial`. Un vacío nunca borra un dato.
3. Si la hora empata, decide el identificador del dispositivo, para que el orden de importación no cambie el resultado.
4. Importar otra vez el mismo archivo no cambia nada, tampoco el historial.

Consecuencia: si alguien borra una respuesta en su tableta, ese borrado no llega a las demás. Para corregir hay que poner el valor correcto.

### Privacidad entre modos

- Lo del coach vive en una sola tabla, `valoraciones`. La exportación de scout no la lee, y hay una prueba que lo revisa.
- Hay tres archivos distintos: **Enviar al coach**, **Lista para scouts** (equipos y partidos) y **Respaldo completo** (solo coach).
- El PIN evita miradas; no cifra los datos. La protección real es que lo del coach nunca llegue a la tableta.

## 5. Orden de trabajo

Te enseño cada parte antes de pasar a la siguiente. Las fechas son límites.

| Parte | Incluye | Límite | Tú pruebas |
|---|---|---|---|
| 0. Base | Proyecto, diseño, PWA instalable, base de datos, primera publicación | 31 dic | Instalarla en la tableta y abrirla en modo avión |
| 1. Equipos y ficha | "¿De qué equipo eres?", nuestro robot, alta, CSV, filtro, perfil, ficha completa, modos y PIN | 2 ene | Llenar una ficha rápida con cronómetro |
| 2. Fotos y puntajes | Cámara, compresión, video de 30 s, máximos por origen | 3 ene | Cámara en la tableta |
| 3. Pasar datos | `.sacbe`, fusión, resumen, respaldo, CSV | 5 ene | Pasar datos entre tableta y celular |
| 4. Partidos | Tablero de botones, cronómetro, fotos y videos del partido, promedios | 6 ene | Observar un partido en video |
| 5. Comparar y alianzas | Tabla, dicho contra visto, avisos, lista, hojas para imprimir | 7 ene | Armar una lista de alianzas |
| 6. Cierre | QR y comparación lado a lado si hay tiempo, criterios 1 a 6, README | 8 ene | Recorrido completo |

- 9 y 10 de enero: ensayo. 11 y 12: ajustes. Desde el 13: solo errores.
- Los QR van al final a propósito: son lo primero que se recorta. Después, la comparación lado a lado.
- La ficha en blanco imprimible no se recorta: es el plan B si se acaba la pila.

## 6. Cómo se comprueba cada criterio

| Criterio | Prueba automática | Necesita a una persona |
|---|---|---|
| 1. Modo avión | Playwright sin conexión: capturar, cerrar, abrir | Sí, con la cámara de la tableta |
| 2. Tres minutos | No | Sí, con alguien que nunca la haya usado |
| 3. Dos dispositivos, 15 equipos | Sí, con importación repetida | Una vez con aparatos reales |
| 4. Tamaños de pantalla | Todas las pantallas a 390 px y tableta en ambos sentidos | Revisión visual |
| 5. Modo Scout | Sí, direcciones a mano y contenido del archivo | No |
| 6. Cálculos | Vitest | No |

Los criterios 1, 3, 4 y 5 se recorren completos en `pruebas/recorridos/criterios.spec.ts`.

## 7. Diseño

- Contraste medido: el vino sobre el fondo da 13.4:1; el cobre sobre crema da 4.3:1, así que queda solo para acentos.
- En modo oscuro el vino casi no se distingue sobre fondo oscuro (1.1:1). Ahí el vino pasa a ser fondo de botones con borde y texto crema.
- La pantalla de cámara recuerda pedir permiso y enfocar el robot, y que está prohibido grabar la entrevista con jueces (A210).

## 8. Fase 2

Se trabaja en la rama `fase-2`. La app publicada no cambia hasta después del regional (15 y 16 de enero de 2027).

| Parte | Estado |
|---|---|
| 1. Base de datos y permisos | **Aplicada en el proyecto `sacbe` de la cuenta del equipo** el 30 de diciembre de 2026, y probada ahí: 475 pruebas, 0 fallas (2 de enero de 2027). El directorio tiene solo equipos inventados |
| 2. Directorio público | **Pantallas listas con equipos inventados** (`src/directorio/`): buscador, perfil, consejos, registro, correcciones, bajas y la pantalla del administrador (`/admin`). **Conectado a la base en la computadora de desarrollo.** La cuenta del administrador ya tiene permiso (2 de enero de 2027); falta probar con ella aprobar y rechazar. Faltan el captcha y traer el CSV del formulario de Google |
| 3. Cuentas y sincronización | **Menú de entrada, iniciar sesión y registrarse** (`src/directorio/Entrada.tsx`), **aplicados en `sacbe`** el 2 de enero de 2027: 475 pruebas, 0 fallas. La cuenta del coach quedó ligada al 39538. Falta probar en vivo un registro completo. Después: cuentas de scouts y sincronización |
| 4. Compartir el robot propio (D14) | Tabla lista; faltan las pantallas |

Lo que hay que cuidar en las siguientes partes:

- **Cuenta de Supabase del equipo:** organización `zeroohmsrobotics`, proyecto `sacbe`. La conexión directa de Claude sigue siendo la personal del coach, así que ahí no se aplica nada.
- **Supabase avisa** que está apagada la revisión de contraseñas filtradas. Hay que decidirlo antes de publicar las cuentas.
- **Antes de publicar el directorio:** captcha, correr `supabase/pruebas/quitar_muestra.sql`, vaciar el espacio `logos`, y poner la dirección y la llave publicable en Vercel.
- **El registro abierto de cuentas está apagado** en Supabase desde el 30 de diciembre de 2026. Así se queda: las cuentas de coach las crea la función `solicitud` y las aprueba un administrador; las de scouts las creará el coach.
- **Usuarios** con número de equipo (`39538-scout1`). El coach crea las cuentas de su equipo con una Edge Function; un administrador aprueba a cada equipo.
- **Horas:** Postgres regresa `+00:00` y la app usa `Z`. Al bajar datos hay que convertirlas, porque la fusión las compara como texto.
- **Borrar es solo del coach en la nube.** En la app un scout puede quitar una foto o un puntaje suyo; falta decidir qué pasa con eso al sincronizar.
- **Dos dispositivos suben a la vez:** comparar `subido_at` antes de escribir, para no pisar lo del otro.
- **Al despublicar un equipo hay que borrar su logo**, porque el bucket es público.

## 9. Qué necesito para empezar

1. Tu OK, con cambios a las dudas si los hay.
2. La cuenta de Vercel del equipo (D12).
3. El logo en SVG, cuando lo tengas. No detiene nada.

Con el punto 1 puedo empezar la parte 0 en esta computadora. El punto 2 hace falta para probar en la tableta.
