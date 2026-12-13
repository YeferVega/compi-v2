# Búsqueda de la FAQ de LegalApp (Fase 4: T4.1 y T4.2)
Estado: aprobada (2026-12-12) · Nivel: Alto (T4.2, endpoint + contenido mostrado; T4.1 es Medio) · Reglas: R10, R11, R6 · Constitución §3, §5, §6

## Objetivo
Mostrar bajo la tarjeta de la ruta "Información relacionada de LegalApp" (mejor ítem + hasta 3 alternativas), con fuente y fecha. Debe tolerar tildes, mayúsculas y errores leves. Es un complemento: nunca reemplaza la ruta ni entra al prompt de Claude.

## Archivos impactados
- `src/domain/faq/match.ts` (+ `.test.ts`): crear. Es puro. `prepararConsulta(q)` usa `normalizar` de `clasificador-sin-ia` y deja solo tokens `[a-z0-9]{2,}`, máximo 12. `elegir(candidatos, umbral)` calcula el puntaje, ordena, aplica el umbral y devuelve `{ mejor, alternativas ≤ 3 } | null`. `aItemPublico` arma la lista blanca. También define el puerto `FaqRepositorio.buscar(texto, terminos) → Candidato[]` y los tipos `ItemPublico` y `Candidato` (readonly).
- `src/server/faq-pg.ts` (+ `.test.ts` con PGlite): crear. Una sola consulta SQL que devuelve un máximo de 20 candidatos con `rango` y `parecido` (ver Decisiones).
- `src/server/http/faq.ts` (+ `.test.ts`): crear. La fábrica `crearGetFaq({ repositorio: () => FaqRepositorio | null, soloLectura: () => Promise<boolean>, umbral, log, timeoutMs })` sigue el patrón de `http/voz.ts`.
- `src/app/api/faq/route.ts` (+ `route.test.ts`): crear. Es fino: conecta `dbLectura`, `puedeEscribir`, `FAQ_UMBRAL` y `console.error`.
- `src/components/FaqRelacionadas.tsx` (+ `.test.tsx`): crear. Es `'use client'`. Usa `react-markdown` **sin** `rehype-raw`, con `skipHtml`, `disallowedElements: ['img']` y `urlTransform`, que solo deja pasar `https:`. Los enlaces llevan `rel="noopener noreferrer"`.
- `tests/arquitectura.test.ts`: crear. Comprueba que `domain/orientar*`, `server/ia*` y `server/orientacion*` no importan `faq`, `contenido` ni `db`.
- `package.json`: agregar la dependencia `react-markdown`.

## Casos borde y fallos
- Largo de `q` después de `trim`: 1 o 201 → 400. 2 y 200 → se busca. Si `q` falta, viene repetido o hay parámetros extra → 400.
- `q` sin tokens útiles (`"!!"`, `"de la"`): responde 200 `{coincidencia:null}` **sin consultar la BD**.
- `"xyzzy"`, o un puntaje por debajo del umbral → `null`. Si hay menos de 4 candidatos, las alternativas pueden ser 0.
- Sin `DATABASE_URL` → 501. Si `puedeEscribir` da true → 503 y el log `[faq] conexión con permiso de escritura`; no se busca (falla cerrado). Un error de BD o un tiempo agotado → 503 y el log `[faq] ${tipoDeError}`, **nunca `q`** (R6).
- Todas las respuestas, incluidos 400, 501 y 503, llevan `cache-control: no-store`. No hay reintentos: la interfaz simplemente no pinta nada.
- Un `respuesta_md` hostil (`<img onerror>`, `[x](javascript:…)`, `http://`) se muestra como texto o sin enlace.
- Empates: se ordena por puntaje redondeado a 6 decimales (desc), luego por prioridad de tipo y luego por `fuente_url` (asc). Así el resultado es determinista.

## Rollback / Compatibilidad
- Datos: no aplica. No hay migración y la consulta solo lee con `compi_lectura`.
- Contrato nuevo `GET /api/faq`. Para revertir basta con quitar la ruta y el componente: la orientación no depende de ellos (§6).

## Criterios de aceptación
- **CA23 (R10)** DADO "deposito ariendo" ENTONCES el mejor match es el ítem sobre el depósito de arriendo.
- **CA24 (R10)** DADO "xyzzy" ENTONCES "sin coincidencia".
- **CA25 (R11)** DADO una coincidencia ENTONCES la respuesta incluye `fuente_url` y `fecha_captura`.
- **CA33 (R10)** DADO "DEPÓSITO de Arriendo" y "deposito de arriendo" ENTONCES el resultado es idéntico.
- **CA34 (R10)** DADO un trámite y un término de glosario con el mismo parecido ENTONCES el trámite es `mejor` y el glosario queda en `alternativas`.
- **CA35 (R11)** DADO una coincidencia ENTONCES cada `ItemPublico` tiene exactamente las 9 claves del contrato (sin `id`, `hash`, `fuente` ni `tsv`), `fecha_captura` en ISO 8601, `alternativas.length ≤ 3` y `mejor` no se repite.
- **CA36** DADO `q` ausente, de 1 o de 201 caracteres ENTONCES 400 sin llamar al repositorio. DADO 2 o 200 caracteres ENTONCES sí se le llama.
- **CA37** DADO sin `DATABASE_URL` ENTONCES 501 con `no-store` y sin red. DADO `puedeEscribir` = true ENTONCES 503 y no se llama a `buscar`.
- **CA38 (R6)** DADO un repositorio que tarda más que `timeoutMs` o lanza un error cuyo mensaje contiene `q` ENTONCES 503 seguro y el log no contiene `q`.
- **CA39** DADO un `respuesta_md` con `<script>`, `<img onerror>`, `javascript:` y un enlace `http://` ENTONCES `FaqRelacionadas` no crea esos elementos ni enlaces que no sean https. Los enlaces https llevan `rel="noopener noreferrer"` y se ve "Actualizado en la fuente el …".
- **CA40** DADO una respuesta 501, 503 o `{coincidencia:null}` ENTONCES `FaqRelacionadas` no pinta nada.
- **CA41** DADO el grafo de imports ENTONCES orientar y el adaptador de Claude no importan `faq`, `contenido` ni `db`: LegalApp no puede llegar al prompt ni a `ruta_id`.

## Pasos
- [x] 1. Rojo → Verde: `domain/faq/match` con candidatos en memoria (CA24, CA33, CA34, CA35, umbral, empates).
- [x] 2. Rojo → Verde: `server/faq-pg` en PGlite. Se sembrará un fixture pequeño: un trámite de depósito de arriendo, un término "Depósito" del glosario, una FAQ y ruido. Cubre CA23, CA24 y CA33 con SQL real.
- [x] 3. Rojo → Verde: `server/http/faq` con fakes (CA25, CA36, CA37, CA38) y luego `route.ts` (CA37 sin env).
- [x] 4. Rojo → Verde: `FaqRelacionadas` con un `fetch` falso (CA39, CA40) y `tests/arquitectura.test.ts` (CA41).
- [ ] 5. (pendiente del orquestador, tras el merge: no se conectó a Neon en esta rama) Calibración con solo lectura en Neon: el `problema` de cada ruta validada y 10 consultas con errores. Se ajusta `FAQ_UMBRAL` y se anota aquí.
- [ ] 6. (tsc, lint, build y suite en verde; faltan qa-auditor y security-reviewer) `tsc`, `lint`, `build`, suite completa → `qa-auditor` y `security-reviewer`.

## Decisiones (propuestas)
- **Ranking:** `puntaje = factorTipo × (0.6·parecido + 0.4·rango)`, calculado en el dominio para poder probarlo sin BD.
  - `parecido = greatest(word_similarity(t, f_unaccent(lower(titulo))), word_similarity(t, …pregunta))`, con `t = f_unaccent(lower(q))`. Es el que tolera "ariendo".
  - `rango = ts_rank_cd(tsv, tq, 32)`, que queda en [0,1). `tq = to_tsquery('spanish', tokens unidos con ' | ')`. Es seguro porque los tokens ya son solo `[a-z0-9]`.
  - El filtro SQL es `tsv @@ tq OR parecido > 0.3`.
  - Se usa `word_similarity` y no `similarity` porque mide la consulta contra el mejor tramo del título, así que no castiga los títulos largos de los trámites.
  - Se usa `> 0.3` explícito y no `<%`: neon-http no permite `SET pg_trgm.*` por consulta. Con unas 1000 filas, un recorrido completo tarda unos pocos ms.
- **Prioridad:** `factorTipo` es tramite 1.0 · faq 1.0 · minuta 0.9 · glosario 0.75. Los ~419 términos de una palabra tendrían si no un parecido alto con casi cualquier consulta. Siguen siendo posibles como alternativas.
- **Umbral [config]:** `FAQ_UMBRAL`, validado con Zod en [0,1] y 0.35 por defecto. CA23 y CA24 lo acotan en PGlite y el paso 5 lo ajusta con datos reales.
- **Timeout:** 3000 ms para toda la petición (`puedeEscribir` + `buscar`) con `Promise.race` y `AbortSignal.timeout`. Si gana el plazo → 503; la consulta huérfana termina sola. `soloLectura` se memoriza por proceso: un true o un error no se cachea, así que se vuelve a comprobar en la siguiente petición.
- **Límite de 200:** basta para el título de una ruta o unas palabras clave, acota el coste de trigramas y evita que se pegue el relato completo (máx. 2000).
- **Texto que envía la interfaz (recomendado):** `ruta.problema` de `rutas.json`, nunca el relato.
  - Es un GET, y la URL con `q` puede quedar en los logs de acceso de Vercel o del CDN. Si fuera el relato, se incumpliría R6/§5.
  - Con texto de la matriz, `q` no tiene datos de la persona y el resultado es determinista para cada ruta.
  - En urgencia o derivación no se busca.
- **Antigüedad:** no se oculta nada por antigüedad en esta fase. La fecha visible basta (R11).

## Notas de implementación (12-dic-2026)
- El 9.º campo de `ItemPublico` es `puntaje` (redondeado a 6 decimales); las otras 8 son las columnas de contenido sin `id`, `hash`, `fuente` ni `tsv`.
- `soloLectura()` devuelve true cuando la conexión es de solo lectura (`!puedeEscribir`); solo se memoriza el true.
- Calibración parcial en PGlite con el fixture (`tests/fixtures/faq/contenido.ts`), umbral 0.35 sin cambios: "deposito ariendo" → trámite 0.65 (glosario 0.39 alternativa); "deposito" → trámite 0.83; "custodia hijos" → 0.73; "xyzzy" y "pension alimentos" → nada; ruido por pregunta 0.22 queda bajo el umbral. Falta confirmar con Neon (paso 5).
- 2026-12-12 Paso 5 (calibración en Neon, solo lectura, 924 ítems), consultas = `ruta.problema` de cada ruta: los resultados pertinentes dan 0.62–0.79 (alimentos 0.71, garantía 0.79, convivencia 0.66, arriendo 0.62) y los impertinentes 0.56–0.58 ("Un posible delito…" → "Lesiones al feto"; "Alguien le debe dinero" → "dinero en un proceso judicial"). Umbral por defecto en producción: **0.6** (las pruebas con fixture siguen en 0.35). Con 0.6, deuda y posible delito no muestran nada (mejor no mostrar que mostrar algo equivocado); urgencia y derivación nunca muestran. Hallazgo: en los datos reales no hay un trámite específico de "depósito de arriendo", así que CA23 solo se cumple con el fixture; en Neon, "deposito ariendo" da 0.41 (glosario "Contrato de depósito"), bajo el umbral. Mejorar la pertinencia (p. ej. una consulta curada por ruta) queda para la Fase 6.
