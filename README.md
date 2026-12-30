# Sacbé

App de scouting y directorio de equipos de FTC, hecha por Zero-Ohms Robotics (FTC 39538). Funciona sin internet y se instala como app en Android.

**Estado:** en construcción. Está lista la base: instalar la app, elegir tu equipo y guardar en el dispositivo. El plan completo está en [PLAN.md](PLAN.md).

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

## Publicar

Vercel publica la rama `master` cada vez que se sube código. La dirección debe quedarse fija: **si cambia, la app instalada empieza vacía** y hay que pasar los datos con un respaldo.

## Poner la app en la tableta

1. Activa la fecha y hora automáticas en los ajustes de Android.
2. Abre la dirección de la app en Chrome, con internet.
3. Menú ⋮ → **Agregar a la pantalla principal** → **Instalar**.
4. Ábrela desde el ícono y elige tu equipo.
5. Pon modo avión, ciérrala y ábrela otra vez. Todo debe seguir ahí.

Cuando hay una versión nueva, la app avisa y tú decides cuándo actualizar.

## Privacidad

- El scouting es de cada equipo y nunca aparece en la parte pública.
- No se guardan nombres, teléfonos ni fotos de alumnos.
- Este repositorio es público. No subas datos reales, respaldos (`.sacbe`), `.csv` ni archivos `.env`.
- Los datos de prueba usan equipos inventados, del 90001 en adelante.

## Carpetas

| Carpeta | Qué hay |
|---|---|
| `contexto/` | Ficha, puntuación, reglas y esquema de la base de datos |
| `src/juego/biobuzz/` | Todo lo que cambia con la temporada |
| `src/datos/` | Base de datos en el dispositivo |
| `src/logica/` | Cálculos, sin pantalla |
| `src/componentes/`, `src/pantallas/` | Lo que se ve |
| `pruebas/` | Pruebas automáticas |
