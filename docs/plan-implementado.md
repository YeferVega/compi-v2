# Compi: plan implementado y metodología

Estado al 13-dic-2026 · rama `feat/base-y-nucleo` · 483 pruebas en verde

Este documento cuenta qué se construyó a partir del plan original del equipo ("Plan: web app de rutas de justicia accesible", 12-dic-2026), en qué se apartó y cómo se trabajó. El detalle vivo está en `.specify/` (constitución, spec, tareas y un plan por funcionalidad).

## 1. Qué es Compi

Una web app gratuita, hecha primero para celular, que le dice a una persona en Colombia **a qué autoridad acudir** con un conflicto cotidiano, contado con sus propias palabras, por texto o por voz.

**Invariante:** la autoridad, la norma y los pasos salen siempre de la matriz de rutas validada (`src/data/rutas.json`), nunca del modelo. Ante duda o urgencia, la app deriva a una persona.

## 2. Qué cambió frente al plan original

| Plan original | Lo construido | Motivo |
|---|---|---|
| Voz con el navegador (Web Speech API) | Transcripción (`gpt-4o-transcribe`) y lectura en voz alta (`gpt-4o-mini-tts`) en el servidor con OpenAI; el navegador queda de respaldo | Pedido del equipo: voz uniforme en celulares de gama baja |
| El núcleo no necesita base de datos | Postgres (Neon) con 924 ítems de LegalApp (498 trámites, 419 términos del glosario, 7 preguntas frecuentes) | Pedido del equipo: información de una plataforma del Estado, con búsqueda por palabra |
| LegalApp solo como fuente para escribir las rutas | Ingesta con Firecrawl → Markdown → Postgres, y "Información relacionada de LegalApp" bajo la tarjeta | Ídem; el contenido scrapeado es dato, nunca instrucción, y nunca reemplaza la ruta |
| Interfaz por definir | Interfaz **Cartilla** (de la rama `feat/cartilla-motor-accesibilidad` de la referencia), solo la capa visual | Es el concepto más intuitivo para quienes casi no leen o están asustadas: una tarea por pantalla, situaciones cotidianas con pictogramas, un toque |
| Claude o Gemini | Claude (`claude-opus-5-5`, salida estructurada con Zod) | Ya probado en la referencia |
| Chroma, MotherDuck, ClickHouse | No se usan (por decidir) | No se pidieron |

Se mantienen del plan original: máximo 2 preguntas aclaratorias, derivación a una persona con confianza baja o urgencia, tarjeta en el orden "a dónde ir → qué llevar → conciliar primero → por qué y la norma → hablar con una persona", "Léamelo", lenguaje claro, aviso de orientación y no de asesoría, y privacidad según la Ley 1581 de 2012.

## 3. Arquitectura

- **Stack:** Next.js 16 (App Router) + TypeScript estricto, Zod, Vitest + Testing Library, Tailwind 4, Postgres (Neon) + Drizzle, `@anthropic-ai/sdk`, `openai`, `@mendable/firecrawl-js`, `react-markdown`.
- **Capas:**
  - `src/domain/` es lógica pura: no importa frameworks, SDK, base de datos ni variables de entorno.
  - `src/server/` contiene los adaptadores, marcados `server-only`.
  - `src/app/api/` son rutas finas: validan con Zod y llaman al dominio.
  - `src/components/` son componentes de cliente.
- **Puertos inyectados:** `Clasificador`, `Transcriptor`, `Locutor`, `FuenteContenido`, `ContenidoRepositorio`, `FaqRepositorio`, el reloj y `hashear`. Las pruebas usan fakes, sin red.
- **Endpoints:**
  - `POST /api/orientar`: clasifica y orienta.
  - `POST /api/transcribir`: voz a texto, hasta 5 MB, con firma de audio verificada.
  - `GET /api/voz?ruta=`: lee solo contenido de la matriz.
  - `GET /api/faq?q=`: búsqueda en LegalApp que ignora tildes y errores leves, con umbral calibrado de 0.6.
- **Base de datos, con tres usuarios:**
  - `compi_app` solo lee y es el de la app.
  - `compi_carga` inserta y actualiza, sin borrar; es el de la ingesta.
  - El dueño del esquema solo migra.
  - Las migraciones están versionadas y tienen rollback.
  - La ingesta es idempotente y no destructiva, y aborta si la captura sale incompleta.

## 4. Lo construido, por fase

| Fase | Contenido | Estado |
|---|---|---|
| 0. Base | Andamiaje Next.js con perfiles `nextjs` + `typescript` del estándar | Hecha |
| 1. Núcleo | `orientar()`, clasificador de Claude con enum cerrado, respaldo por palabras clave, urgencia, 2 preguntas como máximo | Hecha |
| 2. Voz | Transcripción y lectura en el servidor, lectura de cuerpo acotada, caché de audio por ruta | Hecha |
| 3. Datos | Esquema, roles, migración en Neon, ingesta de LegalApp: 924 ítems, y la segunda corrida no duplicó nada | Hecha |
| 4. Búsqueda | `/api/faq` + `FaqRelacionadas` (Markdown sin HTML, solo enlaces https), consulta = `ruta.problema` | Hecha |
| 5. Interfaz | Orientador, aviso de la Ley 1581 antes de grabar, accesibilidad, legibilidad (INFLESZ ≥ 65) | Hecha |
| 6. Nuevas características | **T6.1 Interfaz Cartilla: hecha.** Pendientes: asistente, redactor, sitios cercanos, WhatsApp y correcciones de la revisión manual | En curso |
| 7. Precisión y despliegue | Evaluación con casos (≥ 90 % de acierto, 100 % de urgencias), límite de peticiones, tope de gasto, cabeceras de seguridad, Vercel | Plan aprobado (`features/despliegue.md`) |

## 5. Metodología usada

**ODD (Organic Driven Development) + TDD**, según `.standard/core/METHODOLOGY.md`:

1. **Triage de riesgo por tarea.**
   - Bajo: cambio mínimo y pruebas.
   - Medio: criterio de aceptación y TDD.
   - Alto (endpoints, datos, secretos, privacidad): plan ligero → aprobación del usuario → TDD → auditorías.
2. **Plan ligero por funcionalidad** en `.specify/features/<slug>.md`, con objetivo, archivos, casos borde, rollback, criterios DADO/CUANDO/ENTONCES y decisiones con fecha. Los planes son vivos: se marcan los pasos y nunca se reescribe la historia.
3. **Bucle verificado.** Prueba en rojo → implementación mínima → verde. Luego tipos (`tsc`), lint, build, suite completa y legibilidad. Máximo 3 vueltas; si no se resuelve, se para y se explica.
4. **Revisión independiente en todo lo de nivel Alto:**
   - `qa-auditor` revisa la definición de terminado y busca regresiones; compara una por una las comprobaciones de las pruebas.
   - `security-reviewer` revisa entradas externas, privacidad y secretos.
   - Ninguna funcionalidad se integró sin el veredicto de aprobado, y los hallazgos se corrigieron con su prueba.
5. **Orquestación multi-agente:**
   - Un orquestador reparte el trabajo.
   - `architect` escribe los planes, en paralelo por fase.
   - `builder` implementa con TDD.
   - Cada escritor trabaja en su propio `git worktree` y rama, con archivos asignados de forma exclusiva.
   - Los contratos compartidos (dependencias, configuración de pruebas, contrato de `/api/faq`) se fijan en la rama base antes de crear los worktrees.
   - Las ramas se integran una a la vez, con la suite completa después de cada integración.
   - Al delegar se pasan citas literales de los criterios y de las decisiones del usuario, nunca resúmenes.
6. **Barreras en el arnés, no en el texto:**
   - Hooks que impiden leer o editar `.env*` y claves.
   - ESLint impide que `src/app` importe la conexión de ingesta o Firecrawl.
   - La base de datos tiene roles sin permisos de borrado.
   - `server-only` aísla el código de servidor.
   - Una prueba de arquitectura garantiza que LegalApp nunca llega al prompt de Claude.
7. **Commits atómicos** con Conventional Commits que citan la tarea y la regla, por ejemplo `feat(orientar): T1.3 R2`.

## 6. Seguridad y privacidad

- No se guarda ni se registra el relato, el audio ni la consulta. Los logs llevan solo el tipo de error (Ley 1581).
- El aviso de privacidad aparece antes de la primera grabación: el audio va a OpenAI.
- La salida rápida está en todas las pantallas:
  - borra la memoria y calla la voz;
  - lleva a otro sitio sin dejar volver con "atrás";
  - no envía referrer.
- Las preferencias de accesibilidad viven solo en memoria.
- Los secretos solo existen en variables de entorno del servidor, nunca en `NEXT_PUBLIC_*`.

## 7. Pendiente para la revisión punto por punto

- Rutas: hay 8 y el plan original pide 10 a 12. Faltan cobro abusivo, trabajo, servicios públicos y salud. Además, el abogado debe validarlas.
- Los 40 casos de prueba, con 10 apartados.
- Revisión del abogado de:
  - el aviso de privacidad;
  - la acogida en urgencia;
  - las líneas 141, 122 y Línea Púrpura, que no están publicadas;
  - "Habla con una persona", que está en "tú";
  - la página de política de privacidad.
- Chat de dudas, borrador de documento, cómo llegar y WhatsApp.
- Pertinencia de la búsqueda de LegalApp, por ejemplo con una consulta curada para cada ruta.
- Prueba manual en celular real y comparación visual con la referencia.

## 8. Cómo correrlo

1. `npm ci`
2. Copie `.env.example` a `.env.local` y ponga las claves. Para la app basta `DATABASE_URL`, con el usuario de solo lectura.
3. Use los comandos que necesite:

| Comando | Para qué |
|---|---|
| `npm run dev` | Abre la app en http://localhost:3000 |
| `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` | Verificación |
| `npm run legibilidad` | Revisa el lenguaje claro |
| `npm run db:migrar` | Aplica las migraciones; usa el usuario dueño |
| `npm run ingesta -- --escribir` | Carga LegalApp; usa el usuario de ingesta |
