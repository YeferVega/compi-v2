# Base de datos e ingesta de LegalApp (Fase 3: T3.1 a T3.4)
Estado: aprobada (12-dic-2026); pasos 1 a 5 terminados, falta el paso 6 (Neon) · Nivel: Alto · Reglas: R9, R11 (prepara R10) · Constitución §1 (datos persistentes), §3

## Objetivo
Guardar en Postgres (Neon) el contenido de LegalApp de MinJusticia (trámites, preguntas frecuentes, glosario), traído con Firecrawl y convertido a Markdown. La carga se hace en lote, nunca duplica y nunca borra. La app solo lee, y lo hace con un rol de solo lectura.

## Archivos impactados
- `src/db/schema.ts`: crear. Tabla `contenido` (`id`, `fuente`, `fuente_url` UNIQUE, `tipo` [tramite|faq|glosario|minuta], `titulo`, `pregunta`, `respuesta_md`, `entidad`, `categoria`, `hash`, `fecha_captura`, `tsv`).
- `drizzle/0000_inicial.sql` + `drizzle/0000_inicial.down.sql`: crear.
  - Extensiones `unaccent` y `pg_trgm`, y la función `f_unaccent` IMMUTABLE (`unaccent` no se puede usar en una columna generada).
  - `tsv` generada con `spanish`, índices GIN de `tsv` y trigramas de `titulo`/`pregunta`.
  - Rol `compi_lectura` NOLOGIN con solo `SELECT`.
- `drizzle.config.ts`: crear. Usa `DATABASE_URL_INGESTA`.
- `src/domain/contenido.ts`: crear. `ItemContenido` (Zod), puertos `FuenteContenido` y `ContenidoRepositorio`, y `planificarIngesta(existentes, nuevos)`, que clasifica en nuevos / cambiados / iguales.
- `src/domain/ingesta/parsear-legalapp.ts`: crear. Markdown → `ItemContenido[]` (función pura; se prueba con fixtures).
- `src/domain/ingesta/ingerir.ts`: crear. Recibe fuente, repositorio, reloj y opciones; aplica el mínimo de N ítems (R9) y el modo de prueba (`--dry-run`, que no escribe).
- `src/server/db.ts`: crear. Drizzle con `@neondatabase/serverless`: un cliente de lectura (`DATABASE_URL`) y uno de escritura (`DATABASE_URL_INGESTA`, solo para scripts).
- `src/server/contenido-pg.ts`: crear. `ContenidoRepositorio` con upsert `ON CONFLICT (fuente_url) DO UPDATE … WHERE contenido.hash <> excluded.hash`.
- `src/server/firecrawl.ts`: crear. `FuenteContenido` con `@mendable/firecrawl-js` (render JS, `waitFor`, timeout, pausa entre páginas, user-agent propio).
- `scripts/ingesta.mts`: crear. Por defecto es una prueba que muestra el resumen y no escribe; solo escribe con `--escribir`.
- `tests/fixtures/legalapp/*.md`: crear. Markdown real de la primera captura.
- `package.json`: dependencias `drizzle-orm`, `@neondatabase/serverless`, `@mendable/firecrawl-js`; devDependencias `drizzle-kit`, `@electric-sql/pglite` y `tsx` (los scripts necesitan el alias `@/` y la condición `react-server` por `server-only`).

## Casos borde y fallos
- Captura vacía, con error de SharePoint o con menos de N = 5 ítems: aborta sin escribir y sale con código ≠ 0 (CA20).
- Mismo lote dos veces: no hay filas nuevas (CA21). Un `hash` distinto actualiza la fila sin duplicarla (CA22). El mismo `fuente_url` repetido dentro del lote se deduplica antes de escribir.
- Un ítem que antes estaba y ahora no aparece **no se borra**: se informa como "ausente".
- Firecrawl falla o se agota el tiempo en una página: esa página se omite y se informa; si queda por debajo de N, aborta.
- Markdown con HTML o scripts embebidos: se guarda como texto. Al mostrarlo (Fase 4) se renderiza sin HTML; nunca entra en un prompt como instrucción.
- La app con el rol de lectura intenta escribir: Postgres lo rechaza (se prueba en PGlite).
- Un error de BD en el script deja solo el tipo de error en el log, nunca la URL de conexión.

## Rollback / Compatibilidad
- **Esquema:** `0000_inicial.down.sql` (borra la tabla, la función y el rol; deja las extensiones). Se prueba que sube → baja → sube en PGlite.
- **Datos:** la ingesta solo inserta o actualiza. Antes de la primera escritura real en Neon se crea una rama (snapshot) y se restaura desde ella si el contenido sale mal. Por eso el modo por defecto no escribe: primero se revisa el resumen.
- No hay contratos públicos todavía: `GET /api/faq` llega en la Fase 4.

## Criterios de aceptación
- CA20 DADO un Markdown sin ítems CUANDO se ingiere ENTONCES no se llama a `guardar` y se reporta error.
- CA21 DADO el mismo lote ingerido dos veces ENTONCES el repositorio tiene el mismo número de ítems.
- CA22 DADO un ítem con un `hash` distinto ENTONCES se actualiza sin duplicarse.
- CA30 DADO la migración en PGlite ENTONCES sube, baja y sube sin error, y `compi_lectura` no puede hacer `INSERT`.
- CA31 DADO `--dry-run` (por defecto) ENTONCES no se escribe nada y se muestra el resumen nuevos / cambiados / iguales / ausentes.
- CA32 DADO el fixture real de LegalApp ENTONCES el parser saca ≥ N ítems con `titulo`, `fuente_url` y `respuesta_md` no vacíos.

## Pasos
- [x] 1. Rojo → Verde: `domain/contenido` + `ingerir` con un repositorio en memoria (CA20, CA21, CA22, CA31).
- [x] 2. Esquema + migración (y su `down`) probados en PGlite: extensiones, `tsv`, índices y rol (CA30). Repositorio PG probado contra PGlite.
- [x] 3. Primera captura con Firecrawl en modo de prueba (**gasta créditos de tu clave**) → guardar los fixtures y revisar a mano el Markdown.
- [x] 4. Rojo → Verde: `parsear-legalapp` con los fixtures (CA32). Si `Tramites.aspx` no da ítems, se activa T3.4 (SUIT/datos.gov.co) con el mismo puerto.
- [x] 5. `scripts/ingesta.mts` + verificación (tests, `tsc`, `lint`, `build`) + `qa-auditor` y `security-reviewer`.
- [ ] 6. **Con tu confirmación:** rama en Neon, migrar y primera corrida con `--escribir`; segunda corrida para confirmar 0 cambios.

## Decisiones
- 2026-12-12 Se usa PGlite (Postgres en WASM, con `pg_trgm`, `unaccent` y `spanish`) para probar la migración y el SQL sin red ni base real. Si le falta algo, se usa una rama de Neon solo para la prueba de integración.
- 2026-12-12 Se usa `tsx` para correr los scripts: resuelve `@/` y permite `--conditions=react-server`, así `server-only` no rompe fuera de Next.
- 2026-12-12 El rol de lectura se crea en la migración sin login. El usuario con login se crea en la consola de Neon (`GRANT compi_lectura TO …`), para no poner contraseñas en el repositorio.
- 2026-12-12 Sin columna de "vigente" ni borrado: lo que desaparece de la fuente solo se informa. Se decide en la Fase 4 si se oculta por antigüedad.
- 2026-12-12 Pasos 1 y 2 en verde (160 pruebas, `tsc`, `lint`, `build`). PGlite sí trae `unaccent`, `pg_trgm` y el diccionario `spanish`: no hace falta una rama de Neon para las pruebas. Arranca en unos 5 s, así que las pruebas comparten una instancia por archivo y la vacían (`TRUNCATE`) entre casos.
- 2026-12-12 `fuente_url` solo acepta http(s), porque se mostrará como enlace (evita `javascript:`).
- 2026-12-12 Sin timeout por consulta en `neon-http`: el plazo se pondrá en la petición de `/api/faq` (Fase 4).
- 2026-12-12 Hallazgos de la captura real (paso 3):
  - Firecrawl sí ejecuta el JavaScript de `Tramites.aspx`. Muestra 10 trámites por página de "Alrededor de 500 resultados"; el "Error." de la página es un bloque secundario de SharePoint y no afecta.
  - La paginación (`#tramitepagina li:last-child a.page-link`) solo funciona con clics (acciones de Firecrawl); `#s=11` se ignora. Un lote de 10 páginas da 100 trámites en unos 33 s y una sola petición.
  - `map` solo encontró unas 45 páginas.
  - Cada trámite tiene página de detalle con pregunta, título corto opcional, `(categoría)`, pasos, "¿Dónde acudir?", costo, abogado y normativa con enlaces a SUIN. Al final trae controles de la página: se corta en `LegalApp_ContenidoAdicional`, "Rutas Jurídicas Relacionadas" o el pie.
  - El glosario (~419 términos) y las 7 preguntas frecuentes están en páginas estáticas.
  - **T3.4 (SUIT) no hace falta por ahora.** No se usó la API interna de SharePoint (`_api`): solo las páginas públicas.
- 2026-12-12 Costo estimado de una ingesta completa: unas 500 páginas de detalle más 5 o 6 lotes del listado, es decir unos 510 o más créditos de Firecrawl. `--max-tramites=N` lo acota; por defecto el tope es 600.
- 2026-12-12 Riesgo aceptado: `npm audit` da 4 vulnerabilidades moderadas en `drizzle-kit` (esbuild ≤ 0.24, servidor de desarrollo). Es una devdependencia que no se expone; la "corrección" bajaría `drizzle-kit` a la 0.18.
- 2026-12-12 Paso 5: `npm run ingesta` (prueba por defecto, `--sin-base`, `--max-tramites`, `--escribir`) y `npm run db:migrar` con `tsx --conditions=react-server`. Corrida real `--sin-base --max-tramites=3`: 429 ítems válidos, 0 fallos y nada escrito. 178 pruebas, `tsc`, `lint` y `build` en verde.
- 2026-12-12 Auditoría: `qa-auditor` APROBADO. `security-reviewer`: aprobado con condiciones (3 medios), corregido con TDD:
  - **M1:** `ItemContenidoSchema` rechaza contenido activo (`javascript:`, `data:`, `vbscript:`, `<script>`/`<iframe>`/…, `on*=`) y exige `fuente_url` https en un dominio `.gov.co`.
  - **M2:** rol `compi_ingesta` (SELECT, INSERT, UPDATE; sin DELETE, TRUNCATE ni DDL). El dueño solo migra con `DATABASE_URL_MIGRACION`. `puedeEscribir(db)` sirve para que la app compruebe su rol.
  - **M3:** `src/server/db-ingesta.ts` aparte, con ESLint `no-restricted-imports` en `src/app`, `src/components` y `src/server/http`.
  - **Bajos:** `REVOKE CREATE ON SCHEMA public FROM PUBLIC`; tope de 1000 en `--max-tramites`; pausa entre lotes del listado; aviso si faltan más del 20 % de los ítems guardados.
  - **Observación de QA:** la ingesta aborta con `muchos_fallos` si falla más del 20 % de las páginas.
- 2026-12-12 **Requisitos para la Fase 4** (de la revisión de seguridad):
  - Mostrar `respuesta_md` con un renderizador de Markdown **sin HTML**, con enlaces solo https y `rel="noopener noreferrer"`.
  - El contenido de LegalApp **nunca** entra al prompt de Claude ni influye en `ruta_id`; hace falta una prueba que lo garantice.
  - `/api/faq` llama a `puedeEscribir` y se niega a servir si da true.
  - Rotular la fecha como "Actualizado en la fuente el…" (`fecha_captura` es la del último cambio).
- 2026-12-12 Primera carga real: 551 ítems (419 glosario, 7 faq, 125 trámites) con 76 de ~205 páginas fallidas. El tope del 20 % no abortó porque se medía sobre ítems. Correcciones (QA y seguridad APROBADO con observaciones, todas aplicadas): tope de fallos sobre páginas pedidas; el listado salta de página con `executeJavascript` (`data-page`, n entero ≥ 1) en lotes de 15 (46 acciones < ~50); 429 → esperas de 20 s y 60 s con presupuesto global de 10 reintentos; un lote del listado fallido, el paginador ausente o el presupuesto agotado → `captura_incompleta`, sin escribir; el script imprime los motivos (códigos, sin contenido).
