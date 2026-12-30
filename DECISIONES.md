# Decisiones

Las decisiones acordadas con el coach (D1 a D15) están en [PLAN.md](PLAN.md). Aquí van las técnicas.

## 30 de diciembre de 2026: base

- **La configuración inicial se adelantó a la parte 0.** El espacio y los eventos dependen de qué equipo usa la app, y la base de datos los necesita.
- **Ids fijos a partir del número de equipo.** El espacio, el equipo propio y los eventos se calculan con SHA-256. Así dos tabletas del mismo equipo coinciden sin internet, y dos equipos distintos no chocan al llegar a la nube.
- **La app abre en el Ensayo** hasta que pasa su fecha. Lo del ensayo no se mezcla con el regional.
- **Los JSON de `contexto/` se validan con Zod al abrir.** Si alguien los edita mal, la app y las pruebas lo dicen de inmediato.
- **El tema se guarda en `localStorage`**, aparte de los datos, para que la pantalla no parpadee al abrir.
- **El ícono es provisional** (una S). No es el logo del equipo; se genera con `herramientas/iconos.mjs`.
- **`npm audit` marca 4 avisos moderados** en librerías que solo se usan al compilar (`workbox-build`). No llegan a la app; la corrección automática instala una versión vieja, así que no se aplicó.
