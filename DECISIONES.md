# Decisiones

Las decisiones acordadas con el coach (D1 a D15) están en [PLAN.md](PLAN.md). Aquí van las técnicas.

## 30 de diciembre de 2026: base

- **La configuración inicial se adelantó a la parte 0.** El espacio y los eventos dependen de qué equipo usa la app, y la base de datos los necesita.
- **Ids fijos a partir del número de equipo.** El espacio, el equipo propio y los eventos se calculan con SHA-256. Así dos tabletas del mismo equipo coinciden sin internet, y dos equipos distintos no chocan al llegar a la nube.
- **La app empieza en Ensayo** y se cambia al regional desde el Inicio. Si faltan 2 días o menos y sigue en Ensayo, lo avisa.
- **Los JSON de `contexto/` se validan con Zod al abrir.** Si alguien los edita mal, la app y las pruebas lo dicen de inmediato.
- **El tema se guarda en `localStorage`**, aparte de los datos, para que la pantalla no parpadee al abrir.
- **El ícono es provisional** (una S). No es el logo del equipo; se genera con `herramientas/iconos.mjs`.
- **`npm audit` marca 4 avisos moderados** en librerías que solo se usan al compilar (`workbox-build`). No llegan a la app; la corrección automática instala una versión vieja, así que no se aplicó.

## 30 de diciembre de 2026: datos públicos y rediseño

- **Los equipos y regionales salen de FTCScout** (petición del coach). Se adelantó de la Fase 3. Van guardados con la app porque en el evento no hay internet confiable.
- **El catálogo no revela a quién se observa:** trae a todos los equipos de México, no solo a los que agregamos.
- **La lista de cada regional se trae con un botón.** La del Regional Yucatán (`MXMQ`) todavía no está publicada.
- **Los logos de equipos son los que cada equipo subió a FIRST.** Se muestran sobre blanco y sin recortar.
- **El logo de FTC sí se usa**, a petición del coach; cambia la indicación original. La política de FIRST lo permite a un equipo registrado, sin modificarlo y junto a su nombre y número. Va en la bienvenida, el Inicio y "Acerca de", siempre junto al equipo. No va en el ícono, porque ahí iría solo y modificado.
- **Diseño:** el camino de piedras es el sacbé. Cada piedra es un día que falta o un equipo; no es adorno. Las esquinas cortadas usan `corner-shape`; en navegadores sin soporte se ven redondeadas.
- **El logo de FTC usa la versión oficial transparente para fondos oscuros** ("full-color reverse") sobre el vino, y la normal sobre fondos claros. Así no lleva recuadro blanco y no se modifica.
- **Equipos de todo el mundo, separados por país.** México sale primero y viene incluido. Los demás se bajan al elegirlos (Estados Unidos pesa cerca de 500 KB) y después funcionan sin internet.
- **Los logos de otros países son enlaces** y necesitan internet. FTCScout no permite guardarlos desde el navegador, e incluir los de 26 mil equipos haría pesada la app.
- **Los logos se agregan a mano desde el perfil** y tienen prioridad sobre el público. Por ahora quedan en el dispositivo; compartirlos con otros equipos llega con el directorio (Fase 2).

## 30 de diciembre de 2026: parte 1, ficha de scouting

- **Nuestro robot tiene una sola ficha**, guardada en el Ensayo. Los demás equipos tienen una por evento, para que lo practicado no se mezcle con lo real.
- **Las preguntas de detalle salen después de las rápidas** de su tema, para que abrir "Agregar detalle" no mueva lo que ya se veía.
- **Tocar otra vez una respuesta la quita** y vuelve a "Sin preguntar". "Nada" y "Ninguno" no se combinan con otras opciones.
- **Un número mal escrito no se guarda**, ni se queda el anterior como si fuera bueno.
- **En contactos no se ofrece WhatsApp**, porque suele ser el teléfono personal de alguien. Solo se abren enlaces web o de correo.
- **En computadora el menú va a la izquierda.** En tableta y celular va abajo, al alcance del pulgar.

## 30 de diciembre de 2026: publicación y parte 2

- **La dirección fija es `sacbeftc.vercel.app`.** `sacbe.vercel.app` es de otra persona. La primera, `sacbe-three`, manda a la nueva.
- **La cámara está dentro de la app** y no abre la del sistema, que en tabletas con poca memoria puede cerrar la app. Si no hay permiso, se sube de la galería.
- **Los videos se graban sin sonido**, para no guardar conversaciones, y se detienen solos a los 30 segundos. Si salen de la app a media grabación, se guarda lo que llevaba.
- **Las fotos se redibujan a menos de 300 KB**, lo que también les quita la ubicación. Los videos subidos de la galería se guardan tal cual, con sonido y ubicación si los traen.
- **Autónomo y TeleOp muestran el máximo de cualquier contexto** y dicen debajo si fue solo o de la alianza.
- **Dentro de una consulta de `useLiveQuery` no se calcula nada con `crypto`:** Dexie deja de avisar cambios y la pantalla no se actualiza. Pasó con la ficha propia y hay una prueba.

## 30 de diciembre de 2026: parte 3, pasar datos

- **El `.sacbe` es un ZIP sin comprimir hecho a mano** (`src/intercambio/zip.ts`), sin librería. Las fotos y videos ya vienen comprimidos, y así no hay que cargar el archivo completo en memoria para crearlo. Lleva una suma de control por archivo: si algo llega dañado, no se cambia nada.
- **Con la misma hora decide el valor, no el dispositivo** (cambia lo escrito en el plan). Así el resultado no depende del orden aunque el dato haya pasado por varios dispositivos.
- **Corregir una respuesta propia no cuenta como diferencia.** Solo se avisa cuando dos dispositivos contestaron distinto.
- **Lo que el coach quita o borra no regresa** al recibir un archivo viejo. Si vuelve a agregar el equipo, sí.
- **La lista para scouts no lleva fichas ni contactos**, y un respaldo abierto en modo Scout ignora lo del coach.
- **El respaldo no lleva el PIN.** Se crea otro en el dispositivo nuevo.
- **Primero se prepara el archivo y luego se guarda**, en dos toques: el navegador solo deja compartir justo después de un toque.
- **El selector de archivos no filtra por tipo**, porque Android no conoce `.sacbe` y los escondería.

## 30 de diciembre de 2026: parte 4, partidos

- **Un partido sin terminar no entra a los promedios.** Un conteo a medias parecería el total.
- **Los botones de FLOWER están siempre en su lugar** y un texto dice cuándo se abre (el plan decía que aparecían). Así nada se mueve bajo el dedo a medio partido, y sirven aunque el cronómetro arranque tarde.
- **El tablero va sin el menú de abajo**, para no salirse por error. La pantalla no se apaga mientras corre el tiempo.
- **El tiempo se calcula con la hora de inicio guardada:** si la app se cierra, sigue donde iba. Deshacer sí se pierde al cerrar; para eso están − y +.
- **Los TIPS no se preguntan al terminar** ni entran a los promedios: son de la alianza, y "todo lo demás: ninguno" pondría un cero falso.
- **Un robot que no estaba en la lista** se agrega al evento al empezar a observarlo, no al escribir su número, para que un error de dedo no llene la lista.
- **La elección del coach** de cuál observación cuenta se guarda en la propia observación (`principal`, con su hora) y viaja en los archivos.
- **Un partido corregido no se duplica** si llega otra vez el archivo de un scout con el número viejo.

## 30 de diciembre de 2026: parte 5, comparar y alianzas

- **"Sí lo hace" coincide si se vio en la mitad de los partidos o más** (LEAVE y PARK en AUTO). "Autónomo confiable" pide dos de cada tres completos.
- **El puntaje es "Diferente" desde lo que vale un TIP en TeleOp**, y solo se compara con aliado y sin fouls.
- **La app no pone estrellas ni una calificación general.** Los avisos dicen "A favor" u "Ojo" con su razón, y solo salen si hay datos de los dos robots.
- **Sin dato va al final al ordenar**, no cuenta como 0. Lo que solo dijo el equipo se muestra, pero no cuenta para ordenar.
- **Comparar lee cada tabla una vez y en orden.** Con una lectura por equipo en paralelo, Dexie dejaba de avisar cambios y las estrellas no se pintaban. Hay una prueba.
- **Al arrastrar se escucha en toda la ventana:** cuando la fila cambia de lugar, el navegador suelta el dedo que la sostenía.
- **Un scout que abre esas direcciones regresa al inicio.** Las estrellas y la lista solo viajan en el respaldo del coach.

## 30 de diciembre de 2026: repaso final

- **Si una pantalla falla, la app lo explica** y deja volver al inicio, en vez de quedar en blanco.
- **Un solo aviso fijo cuando algo no se guarda.** Los toques no atrapan sus errores: así el aviso sale siempre, aunque la persona haya bajado en la página.
- **Sin QR en la Fase 1.** Los archivos `.sacbe` cubren lo mismo y llevan fotos.
- **Medido con 40 equipos, 80 partidos y 120 fotos, con el procesador 4 veces más lento:** cada pantalla abre en cerca de 1 segundo.

## 30 de diciembre de 2026: códigos QR

- **Sí hubo tiempo para los QR.** Llevan el mismo `.sacbe`, sin fotos, videos ni logos, y se juntan con las mismas reglas.
- **El respaldo del coach no se pasa por QR**, para que sus notas no queden a la vista en una pantalla.
- **Los códigos se repiten en otro orden cada vuelta.** Así no se pierde siempre el mismo. El orden de lectura no importa.
- **30 equipos con ficha rápida y 20 partidos caben en 30 códigos**, unos 9 segundos por vuelta. Con más de 200 la app pide usar el archivo.
- **"Ya lo recibió" lo dice la persona**, porque el dispositivo que muestra no puede saberlo. Si hay fotos sin mandar, sigue el aviso de que falta enviar.
- **Librerías:** `qrcode-generator` para crear y `jsqr` para leer si el dispositivo no trae lector. Van dentro de la app, sin descargas aparte.

## 30 de diciembre de 2026: Fase 2, base de datos

La migración parte de `contexto/esquema.sql`, que se conserva como referencia. Cambios y por qué:

- **La lista de equipos es privada de cada cuenta** (`equipos`) y el directorio es otra tabla (`directorio`), sin conexión entre las dos. Antes compartían tabla y se podía ver a quién agregó otro equipo.
- **Las llaves del scouting empiezan con `espacio_id`.** Los ids se calculan con el número de equipo y se pueden adivinar. Con llaves globales, un choque le diría a otra cuenta qué hay guardado. Por lo mismo, ninguna referencia puede cruzar de un equipo a otro.
- **Una cuenta es de un solo equipo.** Quien ayude a dos equipos usa dos cuentas.
- **Un equipo sin aprobar o en pausa no ve nada**, y sus datos se conservan.
- **El administrador del directorio no ve el scouting de nadie** desde la app. Pero **quien administra el proyecto de Supabase sí puede abrir toda la base**. Hay que decírselo a cada equipo antes de aceptarlo.
- **Los alias solo pueden ser "Coach" o "Scout N".** La base rechaza un nombre.
- **El robot compartido es una copia aparte** con lo que el equipo eligió. No se guarda quién lo vio.
- **Todos los permisos se dan a mano**, porque Supabase puede abrir las tablas nuevas por su cuenta.
- **Se quitaron la vista `maximos` y las columnas calculadas de `fichas`:** la app ya hace esos cálculos y nada las usaba.
- **Las pruebas corren en Postgres dentro de Node** (`@electric-sql/pglite`), sin Docker ni internet. Es Postgres 19 y Supabase usa 17; `auth` y `storage` son imitaciones mínimas. Hay que repetirlas en el proyecto real.

## 30 de diciembre de 2026: Fase 2, pantallas del directorio

- **Vive en `/directorio`**, no en `/equipos`, que ya es la lista privada del scouting.
- **No se incluye al compilar para publicar** hasta conectar la base. Las pruebas compilan con `--mode muestra`.
- **No lee nada del dispositivo.** Solo usa el catálogo público de FTC para llenar el formulario.
- **El correo y el WhatsApp no se publican si no lo piden.** El correo es obligatorio para confirmar que el registro es real.
- **No se aceptan teléfonos en textos libres.** Un texto con 10 cifras seguidas se rechaza.
- **Los cambios y las bajas se confirman al correo registrado**, porque cualquiera puede abrir ese formulario.
- **El logo va dentro de la solicitud**, achicado a 320 puntos. Llega al bucket público solo cuando se aprueba.

## 30 de diciembre de 2026: Fase 2, base aplicada en Supabase

- **Se aplicó desde el editor SQL del panel**, en el proyecto `sacbe` de la cuenta del equipo. Es Postgres 17.
- **`20261230000000_base.sql` ya no se edita.** Cualquier cambio va en una migración nueva. Como no se aplicó con la herramienta de Supabase, su historial de migraciones está vacío: si después se usa, primero hay que marcar esta como aplicada.
- **`supabase/pruebas/permisos.sql` repite las pruebas en el proyecto real.** Se pega en el editor SQL, usa datos inventados y siempre termina en error a propósito, para que se deshaga todo. El resultado bueno dice "0 fallas". Hay que correrla después de cada cambio a la base.
- **Una solicitud rechazada siempre lleva motivo.** Lo exige la base.

## 30 de diciembre de 2026: Fase 2, pantalla del administrador

- **La app avisa y una persona decide.** Compara el número y el nombre con los datos públicos de FTC, el correo con el registrado y busca solicitudes repetidas.
- **Solo un número repetido, o uno que ya no está en el directorio, impide aprobar.** Lo demás es aviso, porque puede ser un equipo nuevo.
- **Antes de aprobar hay que marcar que el equipo confirmó por correo.** En cambios, bajas y consejos se escribe al correo ya registrado, no al que venga en la solicitud.
- **Una corrección la escribe el administrador sobre los datos actuales**, y pasa por las mismas reglas que un registro.
- **Rechazar pide motivo y se puede deshacer.** La app no manda correos.
- **Hoy `/admin` está abierto porque es una muestra y no se publica.** Con la base conectada pedirá una cuenta de administrador, y los permisos los revisa la base, no la pantalla.

## 30 de diciembre de 2026: Fase 2, directorio conectado a la base

- **`datos.ts` elige de dónde leer:** la nube si hay dirección configurada, o la muestra. Las pruebas usan siempre la muestra.
- **La función `solicitud` repite las reglas del formulario**, porque cualquiera puede llamarla sin la app. Se genera en un solo archivo desde el mismo código, y una prueba revisa que esté al día.
- **Límite de 10 solicitudes por hora por conexión y 300 al día entre todos.** Se cuenta con una huella que no permite saber la dirección y se borra en un día. Falta el captcha antes de publicar.
- **Aprobar es un solo paso dentro de la base** (`aprobar_solicitud`): si algo falla, no cambia nada. Corre con los permisos de quien la llama.
- **El logo se sube después de aprobar**, porque el bucket solo acepta los de equipos publicados. Si falla, se avisa.
- **Una baja borra también las solicitudes resueltas de ese equipo**, que tenían su correo. Queda solo la petición de baja.
- **La parte pública y la del administrador usan conexiones separadas.** Así, aunque haya entrado un administrador, el directorio enseña solo lo público.
- **La sesión del administrador se olvida al cerrar la pestaña.**

## 2 de enero de 2027: Fase 2, menú de entrada y cuentas de Scouting

- **Un dispositivo nuevo abre un menú:** Base de datos (sin cuenta) o Scouting (con cuenta). Después de preparar el dispositivo ya no sale: abre directo en el scouting, y a la base de datos se llega desde Más.
- **La app publicada sigue igual.** El menú y las cuentas no se incluyen al compilar para publicar, como el directorio.
- **Solo se necesita internet para entrar la primera vez.** Después la app no vuelve a revisar la cuenta, porque en el regional puede no haber internet.
- **Registrarse no usa el registro abierto de Supabase.** La función `solicitud` crea la cuenta y una solicitud; sin aprobación no alcanza nada. La contraseña no se guarda en la solicitud.
- **El correo no se comprueba solo.** El administrador confirma con el equipo antes de aprobar, con el correo del directorio si ya está ahí.
- **Un administrador no puede meterse a un equipo que ya existe** (`privado.alta_de_coach`): así no ve el scouting de nadie.
- **Por ahora, todos los dispositivos del equipo entran con la cuenta del coach** y ahí se elige "Los scouts". Las cuentas de cada scout vienen después.
- **Falta recuperar la contraseña.** Necesita un servicio de correo.
- **Las pruebas de navegador usan dos versiones:** el scouting se prueba tal como se publica, y el directorio y las cuentas, en la muestra.
