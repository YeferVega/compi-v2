# Constitución del proyecto: Compi

Principios no negociables de este proyecto. Completan `core/METHODOLOGY.md` del estándar; si chocan, gana este documento y se anota el motivo.

## 1. Reglas de nivel Alto
Siempre se tratan como riesgo Alto (plan, aprobación y auditoría):
- **Decisión de orientación**: elección de ruta, derivación a una persona y detección de urgencia (`domain/orientar`, clasificadores, `rutas.json`).
- **Todo endpoint `src/app/api/**`** (entrada externa): requiere también `security-reviewer`.
- **Integraciones con terceros que reciben datos de la persona**: Claude (texto) y OpenAI (audio).
- **Datos persistentes**: esquema de Postgres, migraciones, roles, ingesta que escribe en la base.
- **Secretos**: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `FIRECRAWL_API_KEY`, `DATABASE_URL*`.
- **Contenido jurídico mostrado**: cualquier cambio en cómo se arma la tarjeta o se citan normas y fuentes.

## 2. Arquitectura
Perfiles `nextjs` + `typescript`. Capas y dependencias (solo hacia adentro):
- `src/domain/`: lógica pura. No importa `next`, SDKs, `fetch`, `process.env` ni la BD. Recibe puertos (`Clasificador`, `Transcriptor`, `Locutor`, `FuenteContenido`, `FaqRepositorio`) y reloj por parámetro.
- `src/server/`: adaptadores con `import 'server-only'` (Claude, OpenAI, Firecrawl, Postgres/Drizzle) y configuración de env validada con Zod.
- `src/app/`: páginas y Route Handlers finos (validan con Zod → llaman al dominio → responden con códigos explícitos).
- `src/components/`: `'use client'` solo en hojas interactivas; nunca importan `src/server/`.
- `scripts/`: procesos en lote (ingesta, evaluación, legibilidad); pueden usar `src/server/`.

## 3. Dominio
- La **autoridad, la norma, los pasos y los documentos** salen solo de `src/data/rutas.json`. El modelo elige `ruta_id` de un enum cerrado o `"ninguna"`.
- Rutas obligatorias: `orientacion_humana` (derivación) y `violencia_familiar` (urgencia).
- **Máximo 2 preguntas aclaratorias** (`MAX_PREGUNTAS = 2`).
- Orden de decisión: urgente → pregunta (si falta un dato y quedan preguntas) → derivar (sin ruta o confianza baja) → ruta.
- Orden de la tarjeta: Ve a → Qué llevar y qué hacer → Antes de demandar → Por qué y norma → Habla con una persona.
- Orientación, no asesoría: la respuesta dice a dónde ir, no qué estrategia seguir; aviso visible siempre.
- El contenido de LegalApp se muestra como "Información relacionada", con `fuente_url` y `fecha_captura`; nunca reemplaza la ruta.

## 4. Integridad y concurrencia
- Solo `npm run ingesta` escribe en la BD, con un rol de escritura; la app usa un rol de **solo lectura**.
- La ingesta es **idempotente** (upsert por `fuente_url`, cambia solo si cambia `hash`) y **nunca borra** datos si la captura sale vacía o falla (falla ruidosa con un mínimo de ítems).
- Las migraciones son versionadas, con instrucciones de rollback, y se prueban hacia arriba y hacia abajo antes de aplicarlas a producción.

## 5. Seguridad y secretos
- Sensibles: relato de la persona, audio, ubicación, datos del documento redactado, claves de API, `DATABASE_URL*`.
- Las claves viven solo en variables de entorno del servidor (`.env.local` en local, Vercel en producción). Nunca `NEXT_PUBLIC_*` para secretos.
- **Ley 1581 de 2012**: no se guarda ni se registra el relato, el audio ni la consulta de la FAQ; los logs llevan solo el tipo de error. Aviso visible antes de grabar: el audio se envía a OpenAI para transcribirlo.
- La ubicación se usa solo en el cliente; el documento redactado se arma en el cliente.
- Prompt injection: el relato va entre `<relato>` y se trata como datos; el Markdown scrapeado nunca entra en un prompt como instrucción.
- Límites de entrada: texto ≤ 2000 caracteres; audio ≤ 5 MB / ~60 s con MIME permitido; timeouts explícitos en toda llamada saliente.

## 6. Resiliencia
- Sin IA o si falla → clasificación por palabras clave (modo `respaldo`); la persona siempre recibe una respuesta.
- Sin transcripción de servidor → escribir o usar el dictado del teclado/navegador.
- Sin locución de servidor → `speechSynthesis` del navegador.
- Sin BD → se oculta "Información relacionada"; la orientación sigue funcionando.
- Los errores al cliente son mensajes seguros, sin trazas ni claves.

## 7. Pruebas
Además de los bordes de `tdd-execution`:
- Los 4 caminos de `orientar` y el tope de 2 preguntas.
- `ruta_id` desconocido o `"ninguna"` → derivación; urgente con o sin ruta.
- Normalización: tildes, mayúsculas, errores de ortografía ("ariendo"), regionalismos.
- Matriz válida: ids únicos, rutas obligatorias presentes, `plantilla` y `sitios` referidos existen.
- Audio vacío, demasiado grande o con MIME inválido; timeout del proveedor → 503 seguro.
- Ingesta: Markdown vacío o sin ítems → aborta sin escribir; una segunda corrida no duplica.
- Sin red en la suite: fakes deterministas en los puertos.
- Evaluación aparte (`npm run evaluar`): ≥ 90 % de acierto y 100 % de urgencias detectadas.

## 8. Idioma y convenciones
- Documentos, interfaz, identificadores de dominio y mensajes en español; trato de "usted"; lenguaje claro (INFLESZ ≥ 65, frases < 20 palabras).
- Nombres técnicos de framework y librerías en su forma original.
