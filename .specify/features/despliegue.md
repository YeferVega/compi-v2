# Precisión y despliegue (Fase 7: T7.1 y T7.2; antes Fase 6)
Estado: aprobada (2026-12-12) · Nivel: Alto (T6.1 es Medio) · Reglas: R2, R5, R6, R7, R8, R13 · Constitución §1 (endpoints, secretos), §5, §6, §7

## Objetivo
Medir el acierto real del clasificador (T6.1) y publicar Compi en Vercel + Neon (T6.2) sin que un abuso agote la memoria, el presupuesto de Claude/OpenAI o la disponibilidad. Ante un límite, la persona sigue recibiendo respuesta (modo `respaldo`, teclado o `speechSynthesis`).

## Archivos impactados
- `src/domain/evaluacion.ts` (+ test): crear. `leerCsv` y `resumir(resultados)` → acierto, urgencias, `aprobado` (≥ 90 % y 100 %). Puro.
- `scripts/evaluar.mts`: crear (de la referencia). `llamar` inyectado, `--pausa-ms`, respeta `Retry-After` en 429, sale ≠ 0 si no aprueba e informa el `modo`.
- `evaluacion/casos.csv`: crear. ≥ 30 casos: cada ruta ≥ 3, ≥ 6 urgencias con frases distintas (sin tildes, regionalismos, "ariendo"), ≥ 4 a `orientacion_humana`.
- `src/domain/limite.ts` (+ test): crear. `crearLimitador({max, ventanaMs, maxClaves}, reloj)` (ventana fija por clave, mapa acotado) y `diaBogota(fecha)` para el presupuesto diario (UTC−5).
- `src/server/http/limite.ts` (+ test): crear. `claveIp(request)` (`x-real-ip`, si no, el primer valor de `x-forwarded-for`, si no, `"desconocida"`) y `conLimite(handler, politica)` → 429 + `Retry-After` + `no-store`. Tope de concurrencia por instancia para transcribir.
- `src/server/orientacion.ts`: modificar. Con el límite por IP o el presupuesto diario de IA agotados, usa `clasificarSinIA` (modo `respaldo`) sin llamar a Claude.
- `src/app/api/{orientar,transcribir,voz}/route.ts`: modificar. `conLimite` + `export const maxDuration`. `/api/faq` lo envuelve quien implemente `faq-busqueda.md`, con la política de abajo.
- `next.config.ts`: modificar. `headers()` con las cabeceras de seguridad.
- `scripts/humo.mts` + `package.json` (`evaluar` y `humo` con `tsx --conditions=react-server`): crear/modificar.
- `.env.example`: agregar `PRESUPUESTO_DIARIO_IA` (opcional; por defecto 2000 llamadas por instancia y día).

## Diseño (decisiones a aprobar)
- **Rate limiting en dos capas.** (1) **Vercel Firewall, reglas de rate limit por ruta** en el borde: cortan antes de invocar la función (protegen la memoria y el costo), sin código, sin secretos nuevos y sin guardar IPs nosotros. (2) **Limitador en memoria por instancia** en código: defensa en profundidad y degradación suave. Con Fluid compute una instancia atiende muchas peticiones, así que el conteo local sirve, aunque no es global.
  Descartados: **tabla en Postgres**, porque exige un rol de escritura en la app y rompe la constitución §4. **Upstash** es un tercero más, con secreto y datos de IP (Ley 1581); queda como adaptador futuro del mismo puerto si la capa 1 no alcanza.
- **Límites por IP** [config]. Son holgados porque casas de justicia y redes móviles (CGNAT) comparten IP.

  | Ruta | Borde (WAF, 429) | Código | Al exceder en código | `maxDuration` |
  |---|---|---|---|---|
  | `/api/orientar` | 60/min | 15 llamadas de IA/min | modo `respaldo` (200, sin Claude) | 60 s (2 × 25 s del SDK + margen) |
  | `/api/transcribir` | 12/min | 6/min y 4 simultáneas por instancia (~15 MB c/u) | 429, la interfaz ofrece el teclado | 60 s |
  | `/api/voz` | 60/min | 30/min | 429 → `speechSynthesis` | 60 s |
  | `/api/faq` | 60/min | 30/min | 429 → se oculta "Información relacionada" | 10 s |
- **Tope de gasto.** El tope duro está en las consolas: créditos prepagados **sin recarga automática**, más el límite de gasto del workspace de Anthropic y el presupuesto con alertas del proyecto de OpenAI. Se suman `max_tokens: 1000` (ya existe), la caché de `/api/voz` y el presupuesto diario en código (`PRESUPUESTO_DIARIO_IA`; al agotarse, modo `respaldo`).
- **Cuerpo:** Vercel corta en 4,5 MB con su propio 413, que no es JSON, antes que los 5 MB de R8. Se propone bajar `MAX_BYTES_AUDIO` a 4 MB ([config] de R8) para que el mensaje seguro sea el nuestro; 60 s de opus pesan menos de 1 MB.
- **Cabeceras** (todas las rutas, en `next.config.ts`):
  - CSP: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`. En desarrollo se agrega `'unsafe-eval'`.
  - `Permissions-Policy: microphone=(self), geolocation=(self), camera=(), payment=(), usb=()`.
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`.
  - Sin nonce: forzaría el render dinámico de todas las páginas. `'unsafe-inline'` en scripts es el costo aceptado; se revisa en T5.x si se agregan orígenes (mapas).
- **Logs:** el 429 y el presupuesto agotado registran solo el tipo (`limite_ip`, `presupuesto`), nunca la IP ni el texto (R6).
- **Voz pregenerada:** se aplaza. El CDN (`s-maxage`) y la memoria ya locutan cada ruta una vez; pregenerar en el build obliga a poner la clave en el build y gasta en cada despliegue.

## Casos borde y fallos
- Limitador: petición N y N+1 en la ventana; en `ventanaMs` − 1 ms y + 0 ms; IP distinta no afectada; sin cabecera de IP → `"desconocida"`; `maxClaves` + 1 IPs → el mapa no crece (se descarta la más vieja).
- Presupuesto: 04:59:59.999Z y 05:00:00.000Z (cambio de día en Bogotá); valor de env inválido → por defecto, sin lanzar.
- Concurrencia: la 5.ª transcripción simultánea → 429; al terminar una (también si falla) se libera el cupo.
- Evaluación: 27/30 (90 %) aprueba y 26/30 no; 100 % de acierto con 1 urgencia no detectada → no aprueba; 429 → espera `Retry-After`; error HTTP → cuenta como falla, no aborta.

## Rollback / Compatibilidad
- Los contratos no cambian; solo se agrega 429 con `Retry-After` (la interfaz lo maneja, coordinar con `interfaz.md`). No hay migraciones: la app solo lee.
- Despliegue: **Instant Rollback** de Vercel al despliegue anterior. Interruptor de emergencia: quitar `ANTHROPIC_API_KEY`/`OPENAI_API_KEY` y volver a desplegar; la app sigue sin IA y sin voz de servidor. Si hay sospecha de fuga, revocar las claves en las consolas.

## Criterios de aceptación
- **CA60** DADO resultados con 27 de 30 aciertos y todas las urgencias detectadas ENTONCES `aprobado = true`; con 26 de 30, o con 30 de 30 y una urgencia no detectada, ENTONCES `aprobado = false` y `npm run evaluar` sale con código ≠ 0.
- **CA61** DADO el límite de código de `/api/orientar` CUANDO la misma IP hace la llamada 16 dentro de 60 s ENTONCES responde 200 en modo `respaldo` sin llamar al modelo; otra IP sigue en modo `ia`, y a los 60 s se reinicia.
- **CA62** DADO 6 transcripciones de una IP en un minuto CUANDO llega la 7.ª ENTONCES 429 con `Retry-After` y `no-store`, sin leer el cuerpo ni llamar al transcriptor; con 4 en curso, la 5.ª simultánea también da 429.
- **CA63** DADO el presupuesto diario de IA agotado CUANDO se orienta ENTONCES el modo es `respaldo` y la urgencia se sigue detectando (R2, R5); a las 00:00 de Bogotá se reinicia.
- **CA64** DADO un 429 o un presupuesto agotado ENTONCES el log no contiene la IP ni el texto de la persona.
- **CA65** DADO la configuración de Next ENTONCES todas las rutas devuelven la CSP con `frame-ancestors 'none'` y `object-src 'none'`, `Permissions-Policy` con `microphone=(self)` y `camera=()`, y `nosniff`.
- **CA66** DADO cada `route.ts` de `/api` ENTONCES exporta `maxDuration`, y `MAX_BYTES_AUDIO` + 64 KB ≤ 4,5 MB.
- **CA67** DADO el despliegue en producción CUANDO corre `npm run humo -- <url>` ENTONCES pasan todas las comprobaciones, el texto canario no aparece en los logs de Vercel y `npm run evaluar -- <url>` da ≥ 90 % de acierto y 100 % de urgencias en modo `ia`.

## Pasos
- [ ] 1. T6.1 Rojo → Verde: `domain/evaluacion` (CA60) + `casos.csv` + `scripts/evaluar.mts`; correr en local con clave (gasta en Anthropic).
- [x] 2. Rojo → Verde: `domain/limite` (bordes de ventana, mapa acotado, `diaBogota`).
- [x] 3. Rojo → Verde: `server/http/limite` + rutas (CA61, CA62, CA64, CA66) y `orientacion` (CA63), con reloj fake y proveedores fake, sin red.
- [x] 4. Rojo → Verde: cabeceras (CA65), con una prueba sobre `headers()` y una de humo con `next start`.
- [ ] 5. Verificar (`tsc`, `lint`, `test`, `build`) + `qa-auditor` + `security-reviewer`.
- [ ] 6. **Con confirmación (acciones externas):**
  - Proyecto en Vercel (Hobby) en la región `iad1`, junto a Neon `aws-us-east-1`. Variables de Production marcadas como Sensitive: `DATABASE_URL` (compi_app), `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENAI_STT_MODEL`, `OPENAI_TTS_MODEL`. Preview sin claves y con Vercel Authentication.
  - Reglas de rate limit del Firewall.
  - Créditos y límites de gasto en las consolas; habilitar la transcripción en el proyecto de OpenAI (hoy da 403 `model_not_found`) y pedir cero retención.
  - Neon: paso 6 de `faq-legalapp.md`.
- [ ] 7. **Con confirmación:** desplegar → `humo` + `evaluar` (CA67). La apertura al público exige T5.1 (aviso de la Ley 1581).

## Decisiones
- 2026-12-13 Auditorías de la capa de límites: `qa-auditor` APROBADO y `security-reviewer` APROBADO con observaciones. Corregido: el tope de concurrencia se revisa antes del límite por IP (no gasta cupo) y registra `concurrencia`. Aceptado y documentado: la IP solo es confiable detrás de Vercel; el límite y el presupuesto son por instancia, así que **el tope duro de gasto se pone en las consolas de Anthropic y OpenAI** (créditos sin recarga automática). Pendiente menor: purga del mapa una vez por ventana y agrupar IPv6 por /64.
- 2026-12-13 Cabeceras (paso 4): `Referrer-Policy: no-referrer` en vez de `strict-origin-when-cross-origin`, para coincidir con `referrer: "no-referrer"` de `src/app/layout.tsx` (salida rápida). Se agregan `worker-src 'self'` y `manifest-src 'self'` (service worker y manifest PWA); `img-src 'self' data: blob:` cubre el QR generado en el navegador; sin `form-action` para no bloquear el enlace a wa.me; `upgrade-insecure-requests` solo fuera de desarrollo.
- 2026-12-13 Cuerpo de `/api/transcribir`: el tope del servidor es 4 MB de audio + 64 KB (`MAX_CUERPO` en `src/server/http/transcribir.ts`), bajo los 4,5 MB de Vercel. `MAX_BYTES_AUDIO` en `src/domain/audio.ts` sigue en 5 MB: bajarlo exige tocar `domain/audio.ts` (pendiente de autorización); no cambia el comportamiento porque el cuerpo ya se corta antes.
- 2026-12-12 Pendientes de la revisión de seguridad de las fases 4-5 (APROBADO, medios 1-2): `/api/faq` necesita límite por IP (30/min) y un tope de concurrencia; el plazo de 3 s no cancela la consulta en Neon, así que hay que poner `statement_timeout` (p. ej. 2 s) al rol `compi_lectura` y, si crece la tabla, un índice GIN `gin_trgm_ops` sobre `f_unaccent(lower(titulo))` para `word_similarity`. Baja 4: la verificación de solo lectura se memoriza por instancia.
- 2026-12-12 Pasa a ser la Fase 7 (decisión del usuario): se ejecuta después de la Fase 6 de nuevas características, y sus límites, tope de gasto y `maxDuration` deben cubrir también `/api/asistente` y `/api/redactar`.
- 2026-12-12 Propuesta: rate limiting con Vercel Firewall + memoria por instancia; tabla en Postgres descartada (§4); Upstash solo si hace falta — ver "Diseño".
