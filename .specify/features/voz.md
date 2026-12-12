# Voz en el servidor (Fase 2: T2.1 a T2.3)
Estado: terminada (12-dic-2026) · Nivel: Alto · Reglas: R6, R8, R13

## Objetivo
Que la persona hable en lugar de escribir y escuche la respuesta con una voz uniforme en cualquier celular. La transcripción y la locución corren en el servidor con modelos pequeños de OpenAI (la API de Claude no recibe audio). Si no hay clave o falla el proveedor, se degrada al teclado o a `speechSynthesis`.

## Archivos impactados
- `package.json`: modificar. Agrega `openai` (SDK oficial).
- `src/domain/audio.ts`: crear. `validarAudio({mime, bytes})` → `{ok} | {ok:false, motivo: vacio|grande|formato}` (lista de MIME permitidos, sin parámetros de codec) y `recortarTranscripcion(texto, 2000)` (corta en un límite de palabra).
- `src/domain/voz.ts`: crear. Puertos `Transcriptor` y `Locutor`, y `textoParaLeer(ruta)` en el orden de la tarjeta (Ve a → Qué llevar → Antes de demandar → Por qué → Habla con una persona).
- `src/server/openai.ts`: crear (`server-only`). Cliente con timeout de 20 s y `maxRetries: 1`, `vozDisponible()`, adaptadores `transcriptorOpenAI` y `locutorOpenAI`; modelos desde `OPENAI_STT_MODEL` / `OPENAI_TTS_MODEL`.
- `src/app/api/transcribir/route.ts`: crear. `POST` multipart con el campo `audio` → `{texto}`.
- `src/app/api/voz/route.ts`: crear. `GET ?ruta=<id>` → `audio/mpeg`, con caché pública.
- `src/components/useGrabacion.ts`: crear (`'use client'`). MediaRecorder → `/api/transcribir`, con respaldo de Web Speech (hook de la referencia `useVoz.ts`).
- Pruebas: `*.test.ts` junto a cada módulo; las rutas se prueban con fakes inyectables (sin red).

## Casos borde y fallos
- Audio: 0 bytes → 400; 5 MB + 1 byte → 413 (también con `Content-Length` declarado); `text/plain` → 415; `audio/webm;codecs=opus` → aceptado; sin el campo `audio` o sin multipart → 400.
- Proveedor: timeout o 5xx → 503 con mensaje fijo; sin `OPENAI_API_KEY` → 501 (la interfaz ofrece el teclado); transcripción vacía → 422 "No le entendimos".
- Transcripción de más de 2000 caracteres → se recorta en una palabra (si no, `/api/orientar` la rechazaría).
- `/api/voz`: ruta inexistente → 404; sin `ruta` → 400; sin clave → 501 (el cliente usa `speechSynthesis`).
- Logs: nunca el audio, la transcripción ni el texto leído; solo el tipo de error (R6).

## Rollback / Compatibilidad
- Dos endpoints nuevos sin datos persistentes; `/api/orientar` no cambia. Rollback: revertir el commit y quitar `openai` del `package.json`.

## Criterios de aceptación
- **CA18** DADO audio vacío → 400; 6 MB → 413; MIME `text/plain` → 415; un proveedor que agota el tiempo → 503 sin traza.
- **CA19** DADO un transcriptor fake que devuelve "no me devuelven el depósito" → 200 `{texto}`.
- **CA26** DADO `GET /api/voz?ruta=arriendo_vivienda` con un locutor fake → 200 `audio/mpeg`, y el texto locutado empieza por la autoridad de esa ruta en `rutas.json`.
- **CA27** DADO `GET /api/voz?ruta=no_existe` → 404, sin llamar al locutor.
- **CA28** DADO que no hay `OPENAI_API_KEY` → `/api/transcribir` y `/api/voz` responden 501 sin llamar a la red.
- **CA29** DADO que el transcriptor falla con un error que contiene el texto dictado → el log no contiene ese texto.

## Pasos
- [x] 1. Rojo: `audio.test.ts` (MIME, límites, recorte) → Verde: `domain/audio.ts`.
- [x] 2. Rojo: `voz.test.ts` (`textoParaLeer`: orden y contenido sacado solo de la ruta) → Verde: `domain/voz.ts`.
- [x] 3. Rojo: `server/http/transcribir.test.ts` (CA18, CA19, CA29) + `app/api/transcribir/route.test.ts` (CA28) → Verde: `server/http/transcribir.ts`, `server/openai.ts`, `route.ts`.
- [x] 4. `server/http/voz.test.ts` (CA26, CA27, R13) + `app/api/voz/route.test.ts` (CA28) → `server/http/voz.ts`, `route.ts`. Las pruebas y el código se escribieron juntos; se confirmó con una mutación que CA27 detecta la regresión.
- [x] 5. `useGrabacion` (sin pruebas de navegador; se valida a mano en Chrome Android y Safari iOS cuando la interfaz exista en T5.1).
- [x] 6. Verificar: `tsc`, `lint`, `test`, `build` y prueba de humo con curl; si hay clave, transcribir un `.webm` real. Después `qa-auditor` + `security-reviewer` y actualizar `tasks.md`.

## Decisiones
- 2026-12-12 Transcripción con `gpt-4o-mini-transcribe` y locución con `gpt-4o-mini-tts` (configurables por env) — Claude no procesa audio; el usuario pidió modelos pequeños en el servidor.
- 2026-12-12 **`/api/voz` solo lee contenido de la matriz (`?ruta=<id>`), no texto libre del cliente.** Así no sirve como TTS gratis para terceros, la respuesta se cachea en el CDN (cada ruta se locuta una sola vez) y nunca recibe datos de la persona. La lectura de respuestas del asistente o del documento usa `speechSynthesis` del navegador, en el cliente.
- 2026-12-12 El componente visual `Grabador` pasa a T5.1, porque todavía no existe el `Orientador`. En esta fase quedan el hook y los endpoints.
- 2026-12-12 Los handlers viven en `src/server/http/*` como fábricas con dependencias inyectadas, porque los archivos `route.ts` de Next solo pueden exportar métodos HTTP. Así se prueban con fakes.
- 2026-12-12 Prueba de humo real con la clave del usuario:
  - `/api/voz?ruta=alimentos` → 200 `audio/mpeg` (~1,3 MB).
  - `/api/transcribir` → 503 seguro, porque OpenAI respondió **403 `model_not_found`** con `gpt-4o-mini-transcribe` y con `whisper-1`. **Acción del usuario:** habilitar los modelos de transcripción en el proyecto de OpenAI (Settings → Project → Limits / modelos permitidos) o usar una clave con permiso sobre `/v1/audio/transcriptions`. Después, volver a correr la prueba.
- 2026-12-12 `tipoDeError` ahora agrega el `code` del proveedor (filtrado con regex de identificador) para diagnosticar sin registrar texto. No usa `constructor.name`, porque en producción está minificado.
- 2026-12-12 Auditoría: `qa-auditor` APROBADO. `security-reviewer`: aprobado con condiciones (3 medios), corregido con TDD:
  - **Medio 1:** `leerCuerpoAcotado` lee en streaming con tope de bytes (413) y de tiempo (408). También se aplicó a `/api/orientar`, lo que cierra el residuo de la Fase 1.
  - **Medio 2:** `/api/voz` guarda en memoria el MP3 por ruta, deduplicando las peticiones simultáneas, y responde 308 a la URL canónica si llegan parámetros extra.
  - **Medio 3:** `coincideFirma` revisa los magic bytes antes de llamar al proveedor (415).
  - **Bajo 2:** `no-store` en `/api/transcribir`.
  - **Bajo 1 (aviso de la Ley 1581, también para el dictado del navegador):** queda en T5.1 y **bloquea el lanzamiento**.
  - Prueba de humo: la voz en memoria pasa de 11 s a 0,03 s; parámetro extra → 308; PDF disfrazado de webm → 415.
- 2026-12-12 Aviso de privacidad antes de la primera grabación: "Su voz se envía a OpenAI para pasarla a texto. No la guardamos." Hay que revisar la retención de datos de la cuenta de OpenAI y pedir cero retención si es posible.
