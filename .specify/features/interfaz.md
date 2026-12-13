# Interfaz accesible (Fase 5: T5.1 en detalle, T5.2 breve)
Estado: aprobada (2026-12-12) · Nivel: Alto (T5.1), Medio (T5.2) · Reglas: R1, R2, R3, R4, R6, R8, R11, R12, R13 · Constitución §3, §5 (Ley 1581), §6, §8

## Objetivo
Las tres pantallas del PDF: contar el caso (texto o voz) → pregunta aclaratoria (si aplica) → tarjeta de la ruta (a dónde ir, qué llevar, conciliación, norma, "Léamelo" y, si es urgente, a quién llamar). Antes de la primera grabación se muestra el aviso de la Ley 1581, porque OpenAI y el dictado del navegador son terceros. **Bloquea el lanzamiento.**

## Archivos impactados (T5.1 en 3 cortes, cada uno con su commit)
**Corte A: pruebas de componentes, preferencias y barra**
- `package.json`: modificar. Agrega en dev `@testing-library/react`, `@testing-library/user-event` y `jsdom`.
- `vitest.config.mts`: modificar. Agrega `setupFiles: ["tests/setup-dom.ts"]` (`afterEach(cleanup)`). Las pruebas `*.test.tsx` declaran `// @vitest-environment jsdom`; las de `node` no cambian.
- `src/components/preferencias.ts` (+test): crear. Se porta de la referencia: `leerPreferencias`, `aplicarPreferencias`, `SCRIPT_PREFERENCIAS` y el límite de la letra entre 0 y 3.
- `src/components/BarraAccesibilidad.tsx` (+test): crear. Se porta casi igual: modo noche, A− / A+ y "Escuchar la página" (`useLectorPagina` ya existe).
- `src/app/layout.tsx`: modificar. Agrega el script de preferencias en `<head>` y `suppressHydrationWarning` en `<html>`.

**Corte B: Orientador y tarjeta**
- `src/components/orientador-estado.ts` (+test): crear. Reducer puro e `interpretarOrientacion(status, cuerpo)`.
- `src/domain/respuesta-publica.ts`: modificar. Agrega `RespuestaPublicaSchema` (Zod, sin lógica) para que el cliente valide la respuesta.
- `src/components/Orientador.tsx` (+test): crear. Se reescribe sobre el reducer.
- `src/components/TarjetaRuta.tsx` (+test): crear. Se reescribe en el orden de la constitución. Recibe `relacionadas?: ReactNode`.
- `src/components/Controles.tsx`: crear. Se portan `MensajeError`, `ListaChevron` e `IconoMicrofono`.
- `src/components/contenido-fijo.ts`: crear. Textos fijos de la interfaz: banda de urgencia (123 / Línea 155), aviso de orientación y "Habla con una persona".
- `src/domain/voz.ts`: modificar. `textoParaLeer` acepta `Pick<Ruta, …>`, para que el cliente la use con `RutaPublica`.
- `src/components/useVoz.ts`: modificar. Agrega `useLeerRuta(ruta)`: primero `/api/voz?ruta=`; si responde 501 o falla, usa `speechSynthesis` con `textoParaLeer`.
- `src/app/page.tsx`: modificar. Monta la barra y el `Orientador`.

**Corte C: grabar con aviso**
- `src/components/aviso-voz.ts` (+test): crear. Guarda el consentimiento con `AVISO_VOZ_VERSION = 1` y un almacén inyectable.
- `src/components/grabacion.ts` (+test): modificar. `interpretarTranscripcion` agrega `{ tipo: "limite" }` para la respuesta 429; `useGrabacion` la trata como paso al teclado.
- `src/components/BotonGrabar.tsx` (+test): crear. Pone el aviso antes de `useGrabacion` y reemplaza al `BotonHablar` de la referencia.

**No se portan:** `Asistente`, `Redactor` y `SitiosCercanos` (T5.3 a T5.5), WhatsApp (T5.6), el texto `resumen` del modelo ni el pie "Modo · ms".

## Decisiones de diseño
- **Pruebas (recomendada: mixta).** La lógica pura va en `.ts` y se prueba en `node`: reducer, interpretar la respuesta, aviso y preferencias. El foco, `aria-live`, el orden de la tarjeta y "no grabar antes del aviso" necesitan un DOM: se prueban con Testing Library en `jsdom`, con `fetch`, `getUserMedia`, `SpeechRecognition` y `speechSynthesis` falsos. Se elige `jsdom` y no `happy-dom` porque es el estándar de Testing Library y tiene `<dialog>` y `Storage` más completos. Probar solo la lógica pura no cubriría el requisito que bloquea el lanzamiento.
- **Estados del Orientador.** El estado tiene `{ pantalla: relato | pregunta(texto) | ruta(respuesta), texto, respuestas[≤2], cargando, error, consulta: n }`. Eventos: `ENVIAR` (si el texto tiene menos de 3 caracteres, muestra un error local y no llama a la red; si ya está cargando, lo ignora), `RESPONDER(valor | "No sé")`, `LLEGÓ(n, respuesta)`, `FALLÓ(n, mensaje)` y `REINICIAR`. Una respuesta con un `n` viejo, por ejemplo después de reiniciar, se ignora. Nunca se envía una 3.ª respuesta. Si el servidor devuelve `pregunta` con 2 respuestas ya enviadas, se muestra un error con "Hable con una persona" (falla cerrado). Si la respuesta no pasa `RespuestaPublicaSchema`, se muestra un error genérico y **nunca** una tarjeta a medias.
- **Tarjeta (R1, constitución §3).** El orden es fijo: [banda de urgencia] → Vaya a (`autoridad`, `costo`, Léamelo) → aviso de derivación (si `derivado`) → Qué llevar y qué hacer (`pasos`, `documentos`) → Antes de demandar (`conciliacion_*`, `alternativas`) → Por qué y normas (`por_que`, `normas` con enlace, "Ruta en revisión" si `!validado`) → Habla con una persona (siempre) → aviso "Orientación, no asesoría" → `relacionadas` → "Consultar otro problema". El único texto jurídico que no sale de la ruta es la banda de urgencia de `contenido-fijo.ts`.
- **FAQ (contrato de la Fase 4, R6, R11).** `consulta = ruta.problema` (de `rutas.json`), recortada a 200 caracteres. **Nunca se envía el relato**, porque `q` va en la URL y puede quedar en los logs de Vercel o del CDN. `FaqRelacionadas` no se monta si `urgente` o `derivado` son verdaderos. La Fase 5 no crea `FaqRelacionadas.tsx`, para no tener dos escritores en el mismo archivo: `Orientador` lo pasa por la propiedad `relacionadas` cuando la Fase 4 se una a la rama. Si hace falta mostrar Markdown, se usa el `react-markdown` de la Fase 4.
- **Consentimiento.** Se guarda `localStorage["compi-aviso-voz"] = "1"` (la versión del aviso). No incluye fecha ni identificadores. Si la versión es otra, el valor no se puede leer o el almacenamiento lanza un error, el aviso **se muestra de nuevo** (falla cerrado). Si no se puede guardar, por ejemplo en navegación privada, se recuerda solo en memoria durante la visita. Cuando cambie el texto del aviso, hay que subir la versión.
- **Aviso (borrador, revisar con el abogado).** Hay una línea fija bajo el micrófono: "Su voz se envía a otra empresa para pasarla a texto. No la guardamos." Al tocar "Hablar" por primera vez se abre un panel en la misma página, con el foco en su título:
  > **Antes de hablar** · Para pasar su voz a texto, la enviamos a OpenAI o al servicio de voz de su teléfono (Google o Apple). Compi no guarda su voz ni lo que cuenta. No diga nombres, cédulas ni direcciones. Puede escribir su caso si lo prefiere.
  > Botones: **"Entiendo, quiero hablar"** (empieza a grabar en el mismo toque, como pide iOS) · **"Prefiero escribir"** (no guarda nada y pasa el foco al campo de texto).
- **Accesibilidad.** Al cambiar de pantalla, el foco va al `h2` nuevo (`tabIndex=-1`). Hay una sola región `role="status"` para "Buscando a dónde ir…", "Grabando…" y "Pasando su voz a texto…". Los errores van en `role="alert"`. Los botones miden ≥ 48 px porque `min-h-11` y `min-h-14` están en rem, con una base de 18 px. Se agrega `prefers-reduced-motion`.

## Casos borde y fallos
- Sin `MediaRecorder` ni dictado: no hay botón; queda la línea "use el micrófono del teclado". Permiso denegado: "Para hablar, permita el uso del micrófono." y el texto sigue igual.
- `/api/transcribir` 501: se pasa al dictado, que ya está cubierto por el aviso; si no hay dictado, se pasa al teclado. Con 503 o 422 se muestra el mensaje del servidor. Una grabación de 60 s se corta sola.
- `/api/orientar`: 400, 408 o 413 muestran el mensaje del servidor; 500 muestra uno genérico. Red caída: "No hay conexión…", con el texto conservado y el botón activo de nuevo. Doble toque: un solo envío.
- Urgencia: la banda `role="alert"` va primero y recibe el foco; no se muestra pregunta ni FAQ. Puede llegar urgente con `orientacion_humana` (CA5).
- `/api/voz` 501, 429 o fallo: se usa `speechSynthesis`. Si no hay ninguno de los dos, no aparece "Léamelo".
- Límite de peticiones (Fase 6): `/api/transcribir` y `/api/voz` pueden responder **429 con `Retry-After`**. No se reintenta solo.
  - `transcribir` → teclado, con "Hay muchas consultas ahora. Escriba su caso o use el micrófono del teclado." y el foco en el campo de texto.
  - `voz` → `speechSynthesis`.
  - `/api/orientar` no devuelve 429: al pasar el límite responde 200 en modo `respaldo`, y la tarjeta se muestra igual.
- Lector de pantalla: TalkBack y VoiceOver anuncian el aviso, el estado y el título de cada pantalla.
- Letra en nivel 3 (28 px) y zoom al 200 %: no hay scroll horizontal. Modo noche: contraste medido en `globals.css`.
- Preferencias corruptas: se usan los valores por defecto. Sin `localStorage`: se aplican igual, pero no se recuerdan.
- R6: nunca se escriben en el almacenamiento, en `console` ni en la URL el relato, las respuestas ni la transcripción.

## Rollback / Compatibilidad
No aplica: no toca la BD ni contratos de API. `RespuestaPublicaSchema` solo agrega tipos. Para revertir, se revierte el corte. Las claves `compi-preferencias` y `compi-aviso-voz` que queden en los teléfonos no hacen daño.

## Criterios de aceptación (CA33 a CA41 los usa la Fase 4; CA60 en adelante, el despliegue)
- **CA50 (Ley 1581)** DADO que no hay consentimiento guardado CUANDO la persona toca "Hablar" ENTONCES se muestra el aviso con el foco en su título y no se llama a `getUserMedia` ni a `SpeechRecognition`.
- **CA51 (Ley 1581)** DADO el aviso CUANDO toca "Entiendo, quiero hablar" ENTONCES se guarda `"1"` en `compi-aviso-voz`, empieza la grabación y la próxima vez no se muestra el aviso. CUANDO toca "Prefiero escribir" ENTONCES no se graba, no se guarda nada y el foco pasa al campo de texto.
- **CA52 (Ley 1581)** DADO `compi-aviso-voz` con otra versión, ilegible, o un `localStorage` que lanza un error ENTONCES el aviso se muestra antes de grabar.
- **CA53 (R1)** DADO una respuesta `ruta` con textos únicos de prueba ENTONCES las secciones salen en el orden Vaya a → Qué llevar y qué hacer → Antes de demandar → Por qué y normas → Habla con una persona, y cada texto jurídico mostrado está en `ruta`. DADO una respuesta que no pasa el esquema ENTONCES no se muestra tarjeta y sí un error.
- **CA54 (R2)** DADO `urgente = true` (con `violencia_familiar` o con `orientacion_humana`) ENTONCES la primera sección es `role="alert"` con "llame al 123" y recibe el foco.
- **CA55 (R3)** DADO una respuesta `pregunta` ENTONCES se muestra con el foco en su título. "No sé" envía `{respuesta: "No sé"}`. Con 2 respuestas enviadas nunca se envía una tercera, y una `pregunta` que llegue en ese momento muestra un error con "Hable con una persona".
- **CA56 (R4)** DADO `derivado = true` ENTONCES se muestra "No tenemos certeza de la entidad correcta…" antes de las secciones, y también la sección "Habla con una persona".
- **CA57 (R8)** DADO `/api/transcribir` → 501 y un navegador sin dictado ENTONCES aparece `role="alert"` "Escriba su caso o use el micrófono del teclado" y el texto escrito se conserva. DADO un permiso denegado ENTONCES aparece "Para hablar, permita el uso del micrófono." DADO `/api/transcribir` → 429 ENTONCES no se reintenta, aparece `role="alert"` con el paso al teclado y el foco va al campo de texto.
- **CA58 (R13)** DADO `/api/voz` → 501 o 429 CUANDO se toca "Léamelo" ENTONCES se llama a `speechSynthesis.speak` con `textoParaLeer(ruta)`. DADO que no hay `speechSynthesis` ni voz en el servidor ENTONCES no aparece el botón.
- **CA59 (R6, R11)** DADO una tarjeta urgente o derivada ENTONCES no se monta `FaqRelacionadas`. DADO una ruta ENTONCES la consulta es `ruta.problema`, nunca el relato. DADO un flujo completo ENTONCES `setItem` solo recibe `compi-preferencias` o `compi-aviso-voz` y `console` no recibe el relato.
- **CA59b (red y foco)** DADO que `fetch` rechaza ENTONCES aparece `role="alert"` "No hay conexión…", el texto se conserva y el botón se reactiva. DADO cualquier cambio de pantalla ENTONCES `document.activeElement` es el `h2` nuevo.

## Pasos (TDD: rojo → verde; `tsc`, `lint`, `test` y `build` en cada corte)
- [x] 1. A (hecho; dependencias y setup ya estaban instalados): una prueba de humo en `jsdom` y una prueba de humo en `jsdom`. Rojo/verde de `preferencias.test.ts` (límites de letra −1, 0, 3 y 4, JSON corrupto, almacenamiento que lanza) y `BarraAccesibilidad.test.tsx` (`aria-pressed`, A− desactivado en 0, anuncio de estado).
- [x] 2. B: `orientador-estado.test.ts` (transiciones, `n` viejo ignorado, tope de 2, esquema inválido) → reducer.
- [x] 3. B: `TarjetaRuta.test.tsx` (CA53, CA54, CA56, CA58, y la parte de FAQ de CA59) → tarjeta + `useLeerRuta`.
- [x] 4. B: `Orientador.test.tsx` (CA55, CA59, CA59b) → Orientador + `page.tsx`.
- [x] 5. C: `aviso-voz.test.ts` (CA52) y `BotonGrabar.test.tsx` (CA50, CA51, CA57) → aviso + botón.
- [ ] 6. Verificación manual en móviles (abajo). Después, `qa-auditor` + `security-reviewer` y actualizar `tasks.md`.

## Verificación en móviles reales (manual, sobre HTTPS)
`getUserMedia` exige HTTPS: no funciona con `http://IP-de-la-LAN:3000`. Opciones: un túnel (cloudflared o ngrok) o un preview de Vercel. El preview es una acción externa y requiere confirmación.
- [ ] **Chrome Android:** el aviso sale solo la primera vez; aceptar abre el permiso del sistema; 5 s de voz → el texto aparece en el campo (`audio/webm`); al negar el permiso sale el mensaje; en modo avión sale el mensaje de conexión; la grabación se corta a los 60 s.
- [ ] **Safari iOS:** se graba en `audio/mp4`, que pasa la firma `ftyp` → 200; la grabación empieza en el mismo toque de "Entiendo"; "Léamelo" suena con y sin el interruptor de silencio; si cambia de app mientras graba, no se cuelga.
- [ ] **TalkBack y VoiceOver:** anuncian el aviso, "Buscando a dónde ir…", el título de cada pantalla y la banda urgente.
- [ ] Letra en nivel 3 y zoom al 200 % sin scroll horizontal; modo noche; navegación solo con teclado o switch, con el foco visible.
- [ ] Sin clave de OpenAI: 501 → dictado o teclado. **Pendiente de la Fase 2:** el 403 `model_not_found` de transcripción.

## T5.2 (Medio, breve): legibilidad (R12) - hecho; el informe da 9 textos en verde y se agregó la barrera `rutas-legibilidad.test.ts`
- Portar `legibilidad.ts` a `src/domain/legibilidad.ts` (+test): conteo de sílabas ("que", "guía", "país", cifras), separación en oraciones e INFLESZ sobre un texto de referencia calculado a mano.
- `scripts/legibilidad.mts` (cambiar en `package.json` `node` por `tsx`): mide cada ruta (`autoridad`, `por_que`, `pasos`, `documentos`, `conciliacion_texto`, `alternativas`, `costo`; sin las citas de normas), las plantillas (cuando existan en T5.4) y el aviso de voz. Imprime los hallazgos y sale con código 1 si algo incumple.
- **CA59c (R12)** DADO un texto con una oración de 26 palabras ENTONCES no cumple; con 25 palabras, sí cumple (de 16 a 25 es solo advertencia). DADO un INFLESZ de 64,9 ENTONCES no cumple; con 65,0, sí cumple.
- Primero se corre el informe. El abogado corrige `rutas.json`. Después se agrega `rutas-legibilidad.test.ts` como barrera en la suite.

## Decisiones
- 2026-12-12 Pruebas mixtas: lógica pura en `node` + Testing Library en `jsdom` — el aviso, el foco y `aria-live` solo se prueban con DOM.
- 2026-12-12 `consulta` de la FAQ = `ruta.problema`; no se monta si `urgente` o `derivado` son verdaderos — `q` va en la URL (R6). Lo pidió el orquestador.
- 2026-12-12 No se muestra el `resumen` del modelo — el texto libre del modelo en la tarjeta va contra R1. **Requiere decisión del usuario.**
- 2026-12-12 Banda de urgencia (123 / Línea 155) como constante en `contenido-fijo.ts`, revisada por el abogado — es la línea nacional y vale para cualquier ruta urgente, incluida `orientacion_humana`. **Requiere decisión del usuario.**
- 2026-12-12 La Fase 5 no crea `FaqRelacionadas.tsx`; usa una propiedad para el hueco — así hay un solo escritor por archivo.
- 2026-12-12 Node 26 define un `localStorage` experimental que tapa el de jsdom (sin `--localstorage-file` no funciona): las pruebas inyectan `tests/almacen-falso.ts` con `vi.stubGlobal`. Sin `jest-dom`, las aserciones usan propiedades nativas del DOM.
- 2026-12-12 `Orientador` recibe `relacionadas?: (consulta) => ReactNode` (render-prop) y `page.tsx` deja el TODO de integración Fase 4; la regla "sin FAQ con urgente/derivado" vive en `consulta-relacionadas.ts` (probada). La tarjeta no repite las frases fijas de conciliación del prototipo: solo `conciliacion_texto` y `alternativas` de la ruta (R1). El estado usa `peticion` (null = no carga) en vez de `cargando` booleano.
- 2026-12-12 Corrección en `useGrabacion`: el efecto de limpieza dependía de `detener` (nuevo en cada render) y cortaba la grabación recién iniciada; ahora solo actúa al desmontar. Lo destapó `BotonGrabar.test.tsx`. El estado de voz (Grabando…, Pasando su voz a texto…) se une a "Buscando a dónde ir…" en una sola región `role="status"` del Orientador.
- 2026-12-12 T5.2: el informe actual no encuentra incumplimientos, por eso la barrera `rutas-legibilidad.test.ts` entra de una vez. Se corrigió el conteo de sílabas de "guía" (la u de "gu" antes de í/é no suena). Las plantillas se suman al informe en T5.4.
