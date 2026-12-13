# Tareas

Nivel de riesgo según `.standard/core/METHODOLOGY.md` §3 y la constitución §1. **Bajo:** directo. **Medio:** criterios (o test de regresión) + `tdd-execution`. **Alto:** `plan-light` → aprobación → `test-writer` → `builder` → `qa-auditor` (+ `security-reviewer` si hay entrada externa).
Agente principal (en modo multi-agéntico): A = architect, T = test-writer, B = builder, Q = qa-auditor, S = security-reviewer.

## Fase 0: base
- [x] **T0.1** `Bajo` (B) Cambiar el perfil del estándar a nextjs: `.claude/settings.json` desde `.standard/profiles/nextjs/templates/settings.json` (con hooks en `.claude/hooks/`) + pre-commit de git.
  *Terminado:* `settings.json` con los permisos de npm/vitest; el pre-commit está instalado (estándar v0.4.0).
- [x] **T0.2** `Bajo` (B) `AGENTS.md`, `CLAUDE.md` (perfiles nextjs + typescript), `.gitignore` de Node/Next y `.env.example`.
  *Terminado:* los documentos no tienen placeholders; `.env.local` está ignorado.
- [x] **T0.3** `Bajo` (B) Andamiaje Next.js + Vitest + `tsconfig` estricto (`noUncheckedIndexedAccess`, `noImplicitOverride`).
  *Terminado:* `npx tsc --noEmit`, `npm run lint`, `npm test` y `npm run build` en verde (12-dic-2026). Nota: `next build` exige y repone `allowJs: true`; se acepta.

## Fase 1: núcleo de orientación
- [x] **T1.1** `Alto` (T→B) Esquema de rutas + `rutas.json`. *CA3; matriz válida.*
- [x] **T1.2** `Alto` (T→B) Clasificador sin IA. *CA6, CA14, CA15.*
- [x] **T1.3** `Alto` (T→B) `orientar()` con puerto `Clasificador` y reloj. *CA1, CA2, CA4, CA5, CA7 a CA12.*
- [x] **T1.4** `Alto` (T→B→S) Adaptador Claude `server-only` + respaldo. *CA13, CA16.*
- [x] **T1.5** `Alto` (T→B→Q,S) `POST /api/orientar`. *CA17.*
  *Terminado (12-dic-2026):* 64 pruebas, `tsc`, `lint` y `build` en verde; prueba de humo con `next start`; `qa-auditor` APROBADO; `security-reviewer`: medios 2 y 3 corregidos (ver `features/nucleo.md`).
  **Pendiente antes de desplegar (T6.2):** rate limiting en `/api/orientar` y tope de gasto en la consola de Anthropic. **No verificado:** la llamada real a Claude (`npm run evaluar` con clave).

## Fase 2: voz en servidor
- [x] **T2.1** `Alto` (T→B→Q,S) Puerto `Transcriptor` + OpenAI + `POST /api/transcribir`. *CA18, CA19, CA28, CA29.*
  **No verificado con el proveedor real:** OpenAI responde 403 `model_not_found` en transcripción con la clave actual. Acción del usuario: habilitar los modelos de transcripción en el proyecto de OpenAI.
- [x] **T2.2** `Medio` (B) Hook `useGrabacion` (MediaRecorder → servidor, con respaldo de dictado del navegador y teclado). El componente visual y el **aviso de privacidad pasan a T5.1**.
- [x] **T2.3** `Alto` (T→B→S) `Locutor` + `GET /api/voz?ruta=`, solo contenido de la matriz, en memoria por ruta, con respaldo `speechSynthesis`. *CA26, CA27, CA28.* Verificado con el proveedor real.
  *Terminado (12-dic-2026):* 140 pruebas, `tsc`, `lint` y `build` en verde; `qa-auditor` APROBADO; `security-reviewer`: medios corregidos (ver `features/voz.md`).

## Fase 3: base de datos e ingesta
- [x] **T3.1** `Alto` (A→B→Q) Esquema Drizzle, migración inicial con roles `compi_lectura` y `compi_ingesta`, y rollback probado en PGlite. *CA30.*
- [x] **T3.2** `Alto` (T→B) `domain/ingesta`: Markdown → `Item[]`, con fixtures reales de LegalApp. *CA20, CA31, CA32.*
- [x] **T3.3** `Alto` (T→B→Q,S) `fuenteLegalApp` (Firecrawl) + `npm run ingesta` / `npm run db:migrar`. *CA21, CA22.*
  *Terminado en código (12-dic-2026):* 192 pruebas, `tsc`, `lint` y `build` en verde. `qa-auditor` APROBADO. `security-reviewer` APROBADO tras corregir 3 medios (ver `features/faq-legalapp.md`).
  *Paso 6 hecho (12-dic-2026):* migración en Neon (`production`); usuarios `compi_app` (solo lectura) y `compi_carga` (ingesta) verificados: sin DELETE ni DDL. Carga real: 924 ítems (498 trámites, 419 glosario, 7 faq). La segunda corrida dejó iguales los 551 ítems de la primera (idempotente). Corrección del recorrido en `140434a` (QA y seguridad APROBADO).
- [ ] **T3.4** `Medio` Fuente de respaldo SUIT/datos.gov.co. **No hace falta por ahora:** Firecrawl sí extrae los trámites.

## Fase 4: búsqueda de la FAQ
- [x] **T4.1** `Medio` (T→B) `domain/faq/match` + `PgFaqRepositorio`. *CA23, CA24.*
- [x] **T4.2** `Alto` (T→B→S) `GET /api/faq` + `FaqRelacionadas`. *CA25.*
  *Terminado (12-dic-2026):* integrado en `feat/base-y-nucleo`. Umbral calibrado en Neon: 0.6. `security-reviewer` APROBADO (medios 1-2 → Fase 7). CA23 se cumple con el fixture; en los datos reales no hay un trámite de "depósito de arriendo" (pertinencia → Fase 6).

## Fase 5: interfaz accesible
- [x] **T5.1** `Alto` `Orientador`, `TarjetaRuta`, `BarraAccesibilidad`, `preferencias` (orden de la tarjeta, foco, `aria-live`) + botón de grabar con **aviso de privacidad de la Ley 1581 antes de la primera grabación** (OpenAI y el dictado del navegador son terceros). **Bloquea el lanzamiento.** Probar la grabación en Chrome Android y Safari iOS.
- [x] **T5.2** `Medio` `legibilidad` + script. *R12.*
  *Terminado (12-dic-2026):* cortes A, B y C + T5.2 integrados. Falta la prueba manual en celular real (Chrome Android, Safari iOS), que necesita HTTPS.

> **Reorganización (12-dic-2026, decisión del usuario):** los deseables pasan a una Fase 6 propia, que se planifica junto con la revisión punto por punto del plan original. Precisión, protección y despliegue pasan a la Fase 7, para que los límites cubran también los endpoints nuevos y el acierto se mida sobre la versión final. Los planes anteriores mencionan T6.1 y T6.2: equivalen a T7.1 y T7.2.

## Fase 6: correcciones y nuevas características (plan nuevo, por escribir)
- [x] **T6.1** `Alto` **Interfaz Cartilla**: dejar el front igual al de la referencia `jlrinconj-mcp/compi`, rama `feat/cartilla-motor-accesibilidad` (commits `aa63d2c`…`520caf2`). Plan: `features/cartilla.md`.
  **Finalidad:** el concepto de cartilla es el apropiado para las personas a quienes va dirigida Compi, porque es muy intuitivo. Funciona como una lección de cartilla: una sola tarea por pantalla, situaciones en palabras cotidianas ("Me deben plata", "Problema con el arriendo"), cada una con un pictograma de significado único que se repite en la pregunta y en las respuestas, y preguntas cerradas que se responden con un toque. Así llega a la respuesta quien casi no lee, casi no usa el celular o está asustada, sin tener que traducir su problema a palabras jurídicas. Suma salida rápida en todas las pantallas, ruta urgente con acogida primero y respeto a los ajustes de accesibilidad del teléfono.
  *Terminado (12-dic-2026):* solo la capa visual, sobre nuestra lógica (backend sin cambios). 483 pruebas. `qa-auditor` y `security-reviewer` APROBADO; hallazgos corregidos. Falta la comparación visual manual con la referencia (375 px y escritorio).
- [x] **T6.0** `Medio` Puertas: campo `puerta` y `puertas_alternativas` en cada ruta (`src/domain/puertas.ts`: comisaría, inspección, centro de conciliación, conciliador en equidad, juez de paz, juez; además Fiscalía, SIC y "otra"), más `mensaje_empatico`, `fecha_revision` y `fuentes` en el esquema. Juez de paz como alternativa en convivencia y deudas (en revisión).
- [x] **T6.7** `Medio` Set de 60 casos y medición de precisión por ruta y por puerta (encargo `encargos/evaluacion.md`; reemplaza a T7.1). *Hecho:* 70 casos en `evaluacion/casos.csv` y `npm run evaluar`; falta la corrida real con Claude. Meta: ≥ 85 % por puerta, 100 % de urgencias, menos de 2 minutos hasta saber a dónde ir.
- [x] **T6.8** `Medio` Tarjeta que explica qué entendimos y a qué puerta ir (`encargos/tarjeta.md`).
- [x] **T6.9** `Alto` Funciona sin conexión: PWA y clasificación local (`encargos/sin-conexion.md`). *Hecho:* manifest, service worker (nunca guarda `/api/*`) y orientación por palabras clave sin red. No probado aún en un teléfono real.
- [x] **T6.10** `Medio` Frase empática por ruta, aviso de audífonos y título discreto (`encargos/empatia.md`). *Hecho:* la frase de violencia queda pendiente de validación jurídica.
- [x] **T6.11** `Alto` Guardar la ruta: enlace `/r/<código>`, QR local, impresión y WhatsApp, con versión discreta (`encargos/guardar.md`; incluye T6.5). *Hecho:* la versión discreta (violencia) solo comparte puerta, 155 y 123, sin enlace, QR ni impresión.
- [x] **T6.12** `Medio` Accesibilidad WCAG 2.2 AA: 320 px, 200 %, foco y avisos (`encargos/accesibilidad.md`). *Hecho:* una sola región de estado ("Buscando a dónde ir…" / "Su ruta está lista"), nombres accesibles probados en las 5 pantallas, CSS para 320 px y letra al 200 %, y `docs/prueba-accesibilidad.md` para VoiceOver y TalkBack. Falta la prueba manual en teléfono.
- [x] **T6.13** `Medio` Vigencia de fuentes: revisión de normas en SIDN y trámites en SUIT, `fecha_revision` y `fuentes` por ruta, informe para el abogado. *Hecho:* `docs/vigia-fuentes.md` (5 rutas para revisar con prioridad) y `fuentes` en cada ruta; `fecha_revision` la pone el abogado al validar.
- [x] **T6.14** `Alto` Redactor sin IA: 3 plantillas (derecho de petición, reclamo por garantía, solicitud de conciliación), aviso en 3 momentos, datos solo en el teléfono, archivo `documento.txt` (`encargos/redactor.md`). Plantillas con `validada: false` hasta revisión jurídica.
- [ ] **T6.2** `Alto` Asistente (`/api/asistente`).
- [ ] **T6.3** `Alto` Redactor con IA (`/api/redactar`): la primera versión, sin IA, es T6.14.
- [x] **T6.4** `Alto` Sitios cercanos ("¿Dónde queda?"): ubicación solo en el teléfono o listas de departamento y municipio, directorio de datos.gov.co (`features/lugares-y-ux.md`). *Hecho:* 1.396 sedes; auditorías APROBADO CON OBSERVACIONES, corregidas. Falta probar con ubicación real en un teléfono. · **T6.5** `Bajo` Compartir por WhatsApp (hecho dentro de T6.11).
- [x] **T6.15** `Medio` Aviso del micrófono como ventana modal y pasos si el micrófono está bloqueado (`features/lugares-y-ux.md`).
- [x] **T6.16** `Bajo` Botones que se acomodan del celular al monitor (`features/lugares-y-ux.md`).
- [x] **T6.17** `Medio` "¿Por qué este camino?": explicación fija por ruta, en revisión jurídica (`features/lugares-y-ux.md`).
- [ ] **T6.6** Correcciones y características que salgan de la revisión punto por punto contra `docs/plan-software.pdf`.

## Fase 7: precisión, protección y despliegue (`features/despliegue.md`)
- [ ] **T7.1** `Medio` `evaluar.mts` + `casos.csv` (≥ 90 % de acierto y 100 % de urgencias).
- [ ] **T7.2** `Alto` Despliegue en Vercel + Neon (acción externa: requiere confirmación). Antes: rate limiting por IP en `/api/*`, tope de gasto en Anthropic/OpenAI (hallazgo medio 1 de seguridad, Fase 1) y límite de duración y cuerpo en la plataforma. El límite de cuerpo en streaming ya está hecho (Fase 2). El rate limiting es más necesario desde la Fase 2: cada `/api/transcribir` usa unos 15 MB de memoria. Opcional: pregenerar los MP3 de `/api/voz` en el build (hoy se generan una vez por instancia en frío). **Debe cubrir también los endpoints de la Fase 6.**

## Matriz regla → tarea
R1 → T1.1, T1.3 · R2 → T1.2, T1.3 · R3 → T1.3 · R4 → T1.3 · R5 → T1.2, T1.4 · R6 → T1.4, T2.1, T4.2 · R7 → T1.5 · R8 → T2.1 · R9 → T3.2, T3.3 · R10 → T4.1 · R11 → T4.2 · R12 → T5.2
