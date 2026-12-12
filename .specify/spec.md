# Spec: Compi, rutas de justicia accesibles

Origen: PDF "Plan: web app de rutas de justicia accesible" (12-dic-2026), repositorio de referencia `jlrinconj-mcp/compi` y decisiones del usuario (voz en servidor, Postgres, Firecrawl sobre LegalApp). Los valores marcados **[config]** son predeterminados ajustables, aún no confirmados.

## 1. Problema
Una persona con un conflicto cotidiano (arriendo, deuda, alimentos, vecinos) no sabe a qué autoridad ir. Tiene que traducir su problema a categorías jurídicas que no conoce, termina en la entidad equivocada, le inadmiten la demanda por no conciliar o abandona el reclamo. Debe llegar a la respuesta en menos de 2 minutos.

## 2. Actores
- **Persona usuaria**: cuenta su problema por texto o voz y recibe a dónde ir.
- **Abogado del equipo**: escribe y valida la matriz de rutas y los casos de prueba.
- **Operador de ingesta**: corre `npm run ingesta` para actualizar el contenido de LegalApp.
- **Proveedores externos**: Claude (clasifica texto), OpenAI (transcribe y lee en voz alta), Firecrawl (scrapea), Neon (Postgres).

## 3. Conceptos
- **Ruta**: entrada validada de `rutas.json` (id, problema, autoridad, por qué, normas, conciliación previa, pasos, documentos, alternativas, costo, derivar_si, plantilla, sitios, urgente, validado, palabras_clave).
- **Clasificación**: `{ruta_id | "ninguna", confianza: alta|media|baja, urgente, pregunta_aclaratoria, resumen, modo: ia|sin_ia|respaldo}`.
- **Resultado**: `pregunta` o `ruta` (con `derivado` y `urgente`).
- **Contenido LegalApp**: ítem scrapeado `{tipo: tramite|faq|glosario|minuta, titulo, pregunta, respuesta_md, entidad, categoria, fuente_url, fecha_captura, hash}`.
- **Coincidencia**: `{mejor, alternativas[≤3]}` o "sin coincidencia".

## 4. Reglas
- **R1 (Alto)** La tarjeta se arma solo con datos de la ruta; el modelo solo elige `ruta_id` de la lista cerrada.
- **R2 (Alto)** Si el caso es urgente, se responde de inmediato sin preguntas, con la ruta urgente o la de derivación, y se marca como urgente.
- **R3 (Alto)** Si falta un dato que cambia la ruta y se han hecho menos de 2 preguntas, se hace UNA pregunta aclaratoria. Con 2 respuestas ya no se pregunta más.
- **R4 (Alto)** Sin ruta, con ruta desconocida o con confianza baja → `orientacion_humana` con `derivado = true`.
- **R5 (Alto)** Si la IA no está disponible o falla, se clasifica por palabras clave; si en las palabras clave hay violencia, es urgente; si hay empate entre rutas, la confianza es baja.
- **R6 (Alto)** No se guarda ni se registra el relato, el audio ni la consulta; los logs solo llevan el tipo de error.
- **R7 (Alto)** `/api/orientar` acepta texto de 3 a 2000 caracteres y como máximo 2 respuestas; si la entrada es inválida, responde 400 con un mensaje seguro.
- **R8 (Alto)** `/api/transcribir` acepta audio ≤ 5 MB **[config]** con MIME `audio/webm|ogg|mp4|mpeg|wav`; si es vacío o inválido → 400; si el proveedor falla o se agota el tiempo → 503 seguro; sin clave → 501 y la interfaz ofrece el teclado.
- **R9 (Alto)** La ingesta es idempotente y no destructiva: si salen menos de N ítems **[config: N = 5]**, aborta sin escribir.
- **R10 (Medio)** La búsqueda de la FAQ ignora tildes, mayúsculas y errores de ortografía leves; devuelve el mejor ítem y hasta 3 alternativas; por debajo del umbral **[config]**, "sin coincidencia".
- **R11 (Medio)** Toda información de LegalApp se muestra con su fuente y su fecha de captura, como complemento de la ruta.
- **R12 (Medio)** Los textos de rutas y plantillas cumplen INFLESZ ≥ 65 y no tienen oraciones de más de 25 palabras.
- **R13 (Alto)** `/api/voz` solo locuta contenido de la matriz (por `ruta_id`), nunca texto enviado por el cliente; sin clave → 501 y el cliente usa `speechSynthesis`.

## 5. Historias
- H1. Como persona usuaria quiero contar mi problema con mi voz para no tener que escribir.
- H2. Como persona usuaria quiero saber a qué entidad ir, qué llevar y si debo conciliar antes, con la norma citada.
- H3. Como persona en riesgo quiero que me digan de inmediato a quién llamar.
- H4. Como persona usuaria quiero escuchar la respuesta en voz alta.
- H5. Como persona usuaria quiero ver la información oficial relacionada (LegalApp) con su fuente.
- H6. Como operador quiero actualizar el contenido de LegalApp sin duplicar ni borrar datos.

## 6. Criterios de aceptación
- **CA1 (R1)** DADO un clasificador que devuelve `ruta_id = "arriendo_vivienda"` CUANDO se orienta ENTONCES la autoridad y las normas del resultado son exactamente las de `rutas.json`.
- **CA2 (R1)** DADO un clasificador que devuelve un `ruta_id` que no existe CUANDO se orienta ENTONCES el resultado es `orientacion_humana` con `derivado = true`.
- **CA3 (R1)** DADO el esquema de salida de la IA ENTONCES `ruta_id` solo admite los ids de la matriz (sin `orientacion_humana`) y `"ninguna"`.
- **CA4 (R2)** DADO `urgente = true` y una pregunta pendiente CUANDO se orienta ENTONCES el resultado es `ruta` (no `pregunta`) y `urgente = true`.
- **CA5 (R2)** DADO `urgente = true` y `ruta_id = "ninguna"` ENTONCES la ruta es `orientacion_humana`, con `derivado = true` y `urgente = true`.
- **CA6 (R2)** DADO el texto "mi pareja me pegó anoche" en modo sin IA ENTONCES la ruta es `violencia_familiar` y `urgente = true`.
- **CA7 (R3)** DADO 0 respuestas y una pregunta aclaratoria ENTONCES el resultado es `pregunta`.
- **CA8 (R3)** DADO 2 respuestas y una pregunta aclaratoria ENTONCES el resultado no es `pregunta`.
- **CA9 (R3)** DADO 1 respuesta y una pregunta aclaratoria ENTONCES el resultado es `pregunta`.
- **CA10 (R4)** DADO confianza `baja` con una ruta válida ENTONCES la ruta es `orientacion_humana` con `derivado = true`.
- **CA11 (R4)** DADO `ruta_id = "ninguna"` sin urgencia ENTONCES `derivado = true`.
- **CA12 (R4)** DADO confianza `alta` y una ruta válida ENTONCES `derivado = false` y la ruta es la elegida.
- **CA13 (R5)** DADO que la IA lanza un error CUANDO se clasifica ENTONCES el modo es `respaldo` y hay resultado.
- **CA14 (R5)** DADO un texto que puntúa igual en dos rutas en modo sin IA ENTONCES la confianza es `baja`.
- **CA15 (R5)** DADO un texto con tildes y mayúsculas ("ARRIÉNDO") ENTONCES normaliza igual que sin tildes.
- **CA16 (R6)** DADO que la IA falla ENTONCES el log no contiene el relato.
- **CA17 (R7)** DADO un cuerpo no JSON → 400; un texto de 2 caracteres → 400; 3 respuestas → 400.
- **CA18 (R8)** DADO audio vacío → 400; 6 MB → 413; MIME `text/plain` → 415; un proveedor que agota el tiempo → 503 sin traza.
- **CA19 (R8)** DADO un transcriptor fake que devuelve "no me devuelven el depósito" → 200 `{texto}`.
- **CA20 (R9)** DADO un Markdown sin ítems CUANDO se ingiere ENTONCES no se llama a `guardar` y se reporta error.
- **CA21 (R9)** DADO el mismo lote ingerido dos veces ENTONCES el repositorio tiene el mismo número de ítems.
- **CA22 (R9)** DADO un ítem con un `hash` distinto ENTONCES se actualiza sin duplicarse.
- **CA23 (R10)** DADO "deposito ariendo" ENTONCES el mejor match es el ítem sobre el depósito de arriendo.
- **CA24 (R10)** DADO "xyzzy" ENTONCES "sin coincidencia".
- **CA25 (R11)** DADO una coincidencia ENTONCES la respuesta incluye `fuente_url` y `fecha_captura`.

- **CA26 (R13)** DADO `GET /api/voz?ruta=arriendo_vivienda` con un locutor fake → 200 `audio/mpeg`, y el texto locutado empieza por la autoridad de esa ruta en `rutas.json`.
- **CA27 (R13)** DADO `GET /api/voz?ruta=no_existe` → 404, sin llamar al locutor.
- **CA28 (R8, R13)** DADO que no hay `OPENAI_API_KEY` → `/api/transcribir` y `/api/voz` responden 501 sin llamar a la red.
- **CA29 (R6)** DADO que el transcriptor falla con un error que contiene el texto dictado → el log no contiene ese texto.

## 7. Fuera de alcance
Estrategia jurídica del caso; casos fuera de Colombia; estado de procesos judiciales; guardar historial de la persona; inicio de sesión. Los posibles delitos solo se derivan a Fiscalía o Policía.

## 8. Datos de demostración
- `src/data/rutas.json` de la referencia (rutas `arriendo_vivienda`, `convivencia_vecinos`, `consumidor_garantia`, `violencia_familiar`, `orientacion_humana`…).
- `evaluacion/casos.csv` (casos como hablaría una persona, más 10 apartados).
- Fixtures Markdown de LegalApp en `tests/fixtures/legalapp/` para la ingesta y el match sin red.
