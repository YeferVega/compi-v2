# Interfaz Cartilla (T6.1)
Estado: aprobada (2026-12-12; condición del usuario: no dañar ninguna funcionalidad que hoy funciona) · Nivel: Alto · Reglas: R1, R2, R3, R4, R6, R8, R11, R12, R13 · Constitución §3, §5 (Ley 1581), §6, §8 · CA50–CA59c siguen vigentes (ver abajo)

## Objetivo
Dejar el front igual al de la referencia `jlrinconj-mcp/compi`, rama `feat/cartilla-motor-accesibilidad`: una tarea por pantalla, pictogramas con un solo significado, salida rápida, ruta urgente con la acogida primero y ajustes de accesibilidad. **Se porta solo la capa visual** ("solo el front nuestra logica funciona, solo necesito la parte visual que se vea igual"). No se portan `domain/motor`, `domain/hechos`, el contrato `hechos/vistas`, la extracción con LLM ni ninguna ruta `api/`. El reducer `orientador-estado.ts`, `/api/orientar`, `/api/transcribir`, `/api/voz` y `/api/faq` no cambian. Todos los textos pasan de "tú" a "usted" ("siempre basado en el lenguaje claro").

## Mapa de pantallas (lo nuestro en la forma de la Cartilla)
- **Marco** (todas): franja cobalto `#1f4fd1` con "compi" y **Salir rápido**; columna `max-w-xl`; pie fijo con la acción principal y el engranaje de **Ajustes**; una sola región `role="status"`; un `h1` por pantalla que recibe el foco.
- **Inicio**: "¿Qué le está pasando?" + campo de texto con `BotonGrabar` en la esquina (mismo aviso de la Ley 1581, misma lógica) + chips de `situaciones.ts` (4 + "Alguien de mi casa me hace daño o me da miedo"). Un chip despacha `ESCRIBIR(texto cotidiano)` + `ENVIAR` al reducer actual: se envía el texto a **nuestro** `/api/orientar`, sin `hechos`. Pie: "Ver a dónde ir". El desplegable "Cómo cuidamos lo que escribe" cuenta lo nuestro: Claude (Anthropic) para el texto y OpenAI o el teléfono para la voz.
- **Pregunta**: el pictograma del chip elegido (o `puerta`), el texto libre de la pregunta como `h1` y "Pregunta n de máximo 2" (`respuestas.length + 1`). La **única** opción de un toque es "No sé" (pictograma `nose`), porque es la única que el backend entiende. También se puede responder escribiendo o con voz (`BotonGrabar`). No se inventan opciones cerradas.
- **Tarjeta** (`derivado = false`, `urgente = false`): pictograma según `ruta.id` (`arriendo_vivienda→casa`, `deuda_me_deben→plata`, `alimentos→familia`, `convivencia_vecinos→ruido`, el resto→`puerta`). Va en **el orden de la constitución, no en el de la referencia**: Vaya a (`autoridad`, `costo`, Léamelo) → Qué llevar y qué hacer (`pasos` + lista de `documentos` para marcar, solo en memoria) → Antes de demandar (`conciliacion_texto`, `alternativas`, con "conciliación" resaltada) → Por qué y normas (desplegable, "Ruta en revisión" si `!validado`) → Habla con una persona (desplegable; abierto si `!validado`) → aviso "Orientación, no asesoría" → `FaqRelacionadas` como ahora. Pie: "Consultar otro problema".
- **Remisión** (`derivado = true`, `urgente = false`): "Una persona puede ayudarle **gratis**" + `AVISO_DERIVACION` + Léamelo (`/api/voz?ruta=orientacion_humana`) + opciones de `HABLA_CON_PERSONA` + el contenido de la ruta `orientacion_humana`. Sin FAQ.
- **Urgente** (`urgente = true`; tiene prioridad sobre Remisión): la acogida como `h1` (recibe el foco) → botón rojo `tel:123` "Si está en peligro ahora, llame al 123" → líneas gratis → bloque de la ruta (`autoridad`, `pasos`, `documentos` de `rutas.json`) → desplegable "Cómo navegar más seguro" → "Consultar otro problema". Sin pie fijo y con "compi" solo `sr-only`, como en la referencia. Sin pregunta ni FAQ.

## Archivos impactados
- `src/components/cartilla/` (crear): `Pictograma.tsx` (SVG en línea, 28 trazos), `boton.ts` (`claseBoton`), `Rotulo.tsx`, `Desplegable.tsx` (`<details>` nativo), `lectura.ts` (+test), `Ajustes.tsx` (+test), `Marco.tsx`, `salir.ts` (+test), `situaciones.ts`, `PantallaInicio.tsx`, `PantallaPregunta.tsx`, `PantallaTarjeta.tsx`, `PantallaRemision.tsx`, `PantallaUrgente.tsx`.
- `src/components/Orientador.tsx` (modificar): elige la pantalla según el estado; registra lo que hay que hacer al salir y el atajo de Shift. `orientador-estado.ts` **no cambia**.
- `src/components/TarjetaRuta.tsx`, `BarraAccesibilidad.tsx`, `preferencias.ts`, `Controles.tsx` y sus pruebas (eliminar o absorber en `PantallaTarjeta` y `Ajustes`).
- `src/components/useGrabacion.ts`, `useVoz.ts` (modificar): solo `registrarAlSalir` para cortar la grabación, el audio y `speechSynthesis`.
- `src/components/BotonGrabar.tsx` (modificar solo el estilo). `contenido-fijo.ts` (ampliar): acogida, líneas, "Cómo navegar más seguro", "Cómo cuidamos lo que escribe" y las opciones de remisión, todo marcado "pendiente de revisión del abogado".
- `src/app/globals.css`, `layout.tsx` (fuente Atkinson Hyperlegible Next, `text-scale`, metadata con "usted", sin `SCRIPT_PREFERENCIAS`), `page.tsx` (solo monta `OrientadorConFaq`).
- `scripts/legibilidad.mts` (modificar): mide también los textos fijos nuevos.

## Decisiones de diseño
- **Dependencias (recomendada: solo Tailwind).** shadcn solo aporta `cva`, `cn` y `Slot` (para `asChild` en `<a>`). Radix también aporta `Checkbox`. Se reemplazan así: `claseBoton({variante, tamano, ancho, alinear})` devuelve las **mismas** cadenas de clases de `ui/button.tsx` y se aplica a `<button>` o `<a>`; la casilla es un `<input type="checkbox">` nativo con estilo. El riesgo es que sin `tailwind-merge` dos clases que chocan (`w-full`/`w-auto`) dependen del orden en el CSS. Por eso las variaciones van como props explícitas y nunca como `className` que sobrescriba. Así el resultado se ve igual, sin 4 dependencias nuevas que habría que aprobar ni auditar. Alternativa: agregar `radix-ui`, `class-variance-authority`, `clsx` y `tailwind-merge`, que **requiere la aprobación del usuario**.
- **Preferencias (recomendada: no guardarlas, como la referencia).** El tema, la letra, el brillo y el contraste viven solo en el estado del `Marco`. "Automático" sigue `prefers-color-scheme` y `prefers-contrast`, y la letra en `rem` respeta la del teléfono. Al cargar se borra la clave vieja `compi-preferencias`. El motivo: aunque R6 no la cubre, en un teléfono compartido una clave guardada es un rastro de que se usó Compi, y la salida rápida debe dejar el menor rastro posible.
- **Salida rápida.** Es la de GOV.UK: cubrir la pantalla → acciones registradas (`REINICIAR`, que además aborta el `fetch`; detener la grabación, el audio y `speechSynthesis`), cada una en su propio `try` → `location.replace(SITIO_NEUTRO)`. El entorno se inyecta (`EntornoSalida`) y el detector de Shift recibe `ahora` por parámetro.
- **Lo que no se porta:** las preguntas cerradas del motor, "Volver" en la pregunta (el reducer no tiene un evento para retroceder), "Mi caso no es de violencia, seguir" (el backend no tiene cómo anular la urgencia) y "Enviar a mi WhatsApp" (es T6.5).

## Casos borde y fallos
- Chip tocado con texto ya escrito: el chip reemplaza el texto (como en la referencia). Chip con carga en curso: desactivado (un solo envío). El texto de cada chip tiene ≥ 3 caracteres y ≤ 2000.
- Chip de daño en modo `respaldo` (sin IA): debe salir urgente. Si no sale, **se ajusta el texto del chip, nunca el clasificador**.
- Llega una urgencia con `orientacion_humana` (CA5): se muestra la pantalla Urgente, no la de Remisión.
- Error de red o 4xx/5xx: el mensaje se muestra sobre la pantalla, que no se desmonta, así que el texto se conserva.
- Letra al 160 % en 360 px: si la franja y el pie suman más del 45 % del alto, dejan de estar fijos (`useFijosCaben`). Zoom al 200 %: sin scroll horizontal. `forced-colors` y `prefers-reduced-motion` se respetan.
- Salida rápida con una grabación o un audio en curso, o con una acción que lanza un error: igual se reemplaza la página. "Atrás" no vuelve al relato, porque es una SPA con una sola URL y se usa `replace`.
- Sin `ResizeObserver` o sin `<dialog>`: los fijos quedan `sticky` y el panel se abre como bloque normal.

## Rollback / Compatibilidad
No aplica a datos ni contratos: no se tocan la BD ni `api/`, y `RespuestaPublicaSchema` sigue igual. Para restaurar la interfaz anterior basta revertir los commits de cada corte. `compi-aviso-voz` se mantiene compatible (`AVISO_VOZ_VERSION` solo sube si cambia el texto del aviso).

## Criterios de aceptación
**Se conservan:** CA50–CA52 y CA57 (`BotonGrabar` no cambia su lógica; sus pruebas solo cambian selectores, y ahora cubren también la pantalla Pregunta). CA53 (el orden se comprueba en el DOM, incluido el contenido dentro de `<details>`). CA55. CA56 literal ("No tenemos certeza…" antes de las opciones de "Habla con una persona"). CA58 (Léamelo = `useLeerRuta`). CA59 (`setItem` ahora solo recibe `compi-aviso-voz`, que es más estricto). CA59c (dominio).
**Se enmiendan (requiere aprobación):** CA54 → "DADO `urgente = true` ENTONCES el `h1` de acogida recibe el foco y el primer elemento interactivo de `main` es `tel:123` con 'llame al 123'". CA59b → "…`document.activeElement` es el `h1` nuevo" (antes decía `h2`).
- **CA70** DADO cualquier pantalla con relato, pregunta o tarjeta CUANDO se toca "Salir rápido" ENTONCES se cubre la pantalla, el estado vuelve a `ESTADO_INICIAL`, se detienen la grabación, el audio y `speechSynthesis`, y se llama a `replace(SITIO_NEUTRO)` (nunca a `assign`). Si una acción lanza un error, igual se llama a `replace`.
- **CA71** DADO el detector CUANDO hay 3 `Shift` en 5000 ms ENTONCES sale. Con 3 `Shift` en 5001 ms, no. Otra tecla no cuenta. Después de salir, el conteo empieza de cero.
- **CA72** DADO `urgente = true` ENTONCES no hay pie fijo, pregunta ni `FaqRelacionadas`, y "compi" es `sr-only`. Manual: el botón del 123 se ve completo sin scroll a 375×667 con letra al 100 %.
- **CA73** DADO la pantalla Inicio CUANDO se toca "Me deben plata" ENTONCES hay **un** `POST /api/orientar` con el cuerpo exacto `{texto: <texto del chip>, respuestas: []}` (sin `hechos` ni `tipo`), y los chips quedan desactivados mientras carga.
- **CA74** DADO el texto del chip de daño CUANDO se orienta en modo sin IA ENTONCES `urgente = true`.
- **CA75 (R6)** DADO un flujo completo (relato → pregunta → tarjeta → salir) ENTONCES ni `history.pushState`/`replaceState` ni la URL contienen el relato; `localStorage.setItem` solo recibe `compi-aviso-voz`; `sessionStorage` no se usa; `console` no recibe el relato.
- **CA76 (Ley 1581)** DADO la pantalla Pregunta y ningún consentimiento guardado CUANDO se toca "Hablar" ENTONCES aparece el aviso y no se llama a `getUserMedia` ni a `SpeechRecognition`.
- **CA77** DADO el panel de Ajustes CUANDO se elige Oscuro, letra 160, brillo 70 y alto contraste ENTONCES el marco tiene `data-tema="Oscuro"`, `data-contraste="true"`, `--brillo: 0.7` y `--text-cuerpo` con tope de 36 px. "Restablecer" vuelve a `INICIALES`. No se escribe nada en ningún almacenamiento.
- **CA78** DADO `globals.css` ENTONCES cada par texto/fondo de los temas claro, oscuro y alto contraste tiene ≥ 4,5:1 y el foco y los bordes tienen ≥ 3:1 (fórmula WCAG en la prueba). Todo botón y enlace de las pantallas tiene un alto mínimo ≥ 48 px (`min-h-12` o mayor) y foco visible.
- **CA79 (lenguaje claro)** DADO los textos de `contenido-fijo.ts` y `situaciones.ts` ENTONCES no tienen tuteo (lista: `\btú\b`, `\btu\b`, `\bte\b`, `puedes`, `estás`, `cuéntalo`, `toca`, `llama`, `escribes`, `vives`) y `npm run legibilidad` sale en verde.
- **CA80 (R1)** DADO una ruta con textos únicos ENTONCES cada texto jurídico visible en la Tarjeta, la Remisión o la Urgente está en `ruta` o en `contenido-fijo.ts`, y en la Pregunta el único botón de opción es "No sé".

## Pasos (TDD; cada corte deja la app funcionando: `tsc`, `lint`, `test`, `build`)
- [x] 1. Base: `globals.css`, `layout`, `Pictograma`, `claseBoton`, `Rotulo`, `Desplegable`, `lectura`, `Ajustes` y `Marco` envuelven al Orientador actual (CA77, CA78).
- [x] 2. `salir.ts` + `BotonSalirRapido` + Shift + registros en voz y grabación (CA70, CA71).
- [x] 3. Inicio + `situaciones.ts` (CA73, CA74, CA50–52, CA57).
- [x] 4. Pregunta (CA55, CA76, parte de CA80).
- [x] 5. Tarjeta y Remisión; se retiran `TarjetaRuta`, `BarraAccesibilidad` y `preferencias` (CA53, CA56, CA58, CA59, CA80).
- [x] 6. Urgente + `contenido-fijo.ts` (CA54 enmendado, CA72) y CA75, CA79 sobre el flujo completo.
- [ ] 7. Comparación visual, luego `qa-auditor` + `security-reviewer` (privacidad y salida rápida) y actualizar `tasks.md`.

## Comparación visual con la referencia (manual)
Se corren la referencia (`npm run dev -- -p 3001` en el clon) y Compi (`:3000`). En Chrome, con el modo dispositivo, se toman capturas lado a lado a **375×667** y **1280×800** de: Inicio, Inicio con error, Pregunta, Tarjeta (desplegables abiertos), Remisión, Urgente, panel de Ajustes, Oscuro, alto contraste y letra al 160 %. Lista de revisión: color de la franja y del 123, fuente Atkinson, radios de 6 px, bordes de 2 px, chips en 1 columna por debajo de 480 px, pictogramas, pie fijo, foco visible y salida rápida en todas las pantallas. Las diferencias aceptadas son las de "Lo que no se porta" y el orden de la tarjeta.

## Decisiones
- 2026-12-12 Auditorías: `qa-auditor` APROBADO (sin regresión de lógica) y `security-reviewer` APROBADO con observaciones. Corregido: `Referrer-Policy: no-referrer` (el sitio al que lleva salir rápido no sabe que venía de Compi); Shift mantenido (teclas repetidas) no activa la salida; el dictado se descarta con `abort()` al salir; "Léamelo" restaurado en la pantalla urgente (la tarjeta anterior lo tenía); restauradas las aserciones perdidas de la barra (límites de la letra, anuncio `role=status`, "Escuchar la página" solo con síntesis, que además destapó un fallo real: `"speechSynthesis" in window` era true con el valor vacío). Queda para la revisión punto por punto: "Habla con una persona" (CA56, forma "tú"), que `npm run legibilidad` mida `contenido-fijo.ts`, y CSP completa (Fase 7).
- 2026-12-12 Solo la capa visual; el reducer y las API no cambian — decisión del usuario.
- 2026-12-12 Trato de "usted" en todos los textos portados — decisión del usuario (constitución §8).
- 2026-12-12 Orden de la tarjeta de la constitución, no el de la referencia — si chocan, gana la constitución.
- 2026-12-12 Solo Tailwind, sin shadcn/Radix — mismo aspecto, sin dependencias nuevas. **Requiere decisión del usuario.**
- 2026-12-12 Preferencias solo en memoria y se borra `compi-preferencias` — menos rastro en teléfonos compartidos. **Requiere decisión del usuario.**
- 2026-12-12 Líneas 141, 122 y Línea Púrpura (Bogotá, WhatsApp): se recomienda publicar solo 123 y 155 (ya aceptadas) hasta que el abogado valide las demás. **Requiere decisión del usuario y validación del abogado.**
- 2026-12-12 ¿Borrar `compi-aviso-voz` al salir rápido? Se recomienda sí: si se borra, el aviso vuelve a salir, que es lo seguro. **Requiere decisión del usuario.**
- 2026-12-12 (implementación) Cortes 5 y 6 se confirmaron juntos. Quedó pendiente: `scripts/legibilidad.mts` debe medir también `contenido-fijo.ts` (hoy lo cubre `texto.test.ts`, CA79); la comparación visual manual y las auditorías del paso 7.
- 2026-12-12 (implementación) "Escuchar la página" se conservó dentro del panel de Ajustes (no se pierde funcionalidad). El `h2` "Vaya a" precede al `h1` con la autoridad para no cambiar el orden comprobado en CA53.
