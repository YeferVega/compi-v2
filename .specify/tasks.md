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
- [ ] **T2.1** `Alto` (T→B→Q,S) Puerto `Transcriptor` + OpenAI + `POST /api/transcribir`. *CA18, CA19.*
- [ ] **T2.2** `Medio` (B) Componente `Grabador` (MediaRecorder, aviso de privacidad, `aria-live`).
- [ ] **T2.3** `Alto` (T→B→S) `Locutor` + `/api/voz`, con respaldo `speechSynthesis`.

## Fase 3: base de datos e ingesta
- [ ] **T3.1** `Alto` (A→B→Q) Esquema Drizzle, migración inicial, roles, rollback.
- [ ] **T3.2** `Alto` (T→B) `domain/ingesta`: Markdown → `Item[]`. *CA20.*
- [ ] **T3.3** `Alto` (T→B→Q,S) `FirecrawlFuente` + `scripts/ingesta.mts`. *CA21, CA22.*
- [ ] **T3.4** `Medio` Fuente de respaldo SUIT/datos.gov.co (si Firecrawl no extrae los trámites).

## Fase 4: búsqueda de la FAQ
- [ ] **T4.1** `Medio` (T→B) `domain/faq/match` + `PgFaqRepositorio`. *CA23, CA24.*
- [ ] **T4.2** `Alto` (T→B→S) `GET /api/faq` + `FaqRelacionadas`. *CA25.*

## Fase 5: interfaz accesible y deseables
- [ ] **T5.1** `Medio` `Orientador`, `TarjetaRuta`, `BarraAccesibilidad`, `preferencias` (orden de la tarjeta, foco, `aria-live`).
- [ ] **T5.2** `Medio` `legibilidad` + script. *R12.*
- [ ] **T5.3** `Alto` Asistente (`/api/asistente`).
- [ ] **T5.4** `Alto` Redactor (`/api/redactar` + plantillas).
- [ ] **T5.5** `Medio` Sitios cercanos. · **T5.6** `Bajo` Compartir por WhatsApp.

## Fase 6: precisión y despliegue
- [ ] **T6.1** `Medio` `evaluar.mts` + `casos.csv` (≥ 90 % de acierto y 100 % de urgencias).
- [ ] **T6.2** `Alto` Despliegue en Vercel + Neon (acción externa: requiere confirmación). Antes: rate limiting por IP en `/api/*`, tope de gasto en Anthropic/OpenAI (hallazgo medio 1 de seguridad, Fase 1) y límite de cuerpo en streaming o de plataforma (hoy un cuerpo chunked sin Content-Length se lee entero antes del 413).

## Matriz regla → tarea
R1 → T1.1, T1.3 · R2 → T1.2, T1.3 · R3 → T1.3 · R4 → T1.3 · R5 → T1.2, T1.4 · R6 → T1.4, T2.1, T4.2 · R7 → T1.5 · R8 → T2.1 · R9 → T3.2, T3.3 · R10 → T4.1 · R11 → T4.2 · R12 → T5.2
