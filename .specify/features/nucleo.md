# Núcleo de orientación (Fase 1: T1.1 a T1.5)
Estado: propuesta · Nivel: Alto · Reglas: R1, R2, R3, R4, R5, R6, R7

## Objetivo
Dado el relato de la persona (y como máximo 2 respuestas), decidir si se hace una pregunta aclaratoria, qué ruta validada mostrar o si se deriva a una persona, sin que el modelo invente autoridades ni normas. Si no hay IA, la decisión sale por palabras clave.

## Archivos impactados
- `src/data/rutas.json`: crear. Copia literal de la referencia (8 rutas, contenido del abogado).
- `src/domain/rutas.ts`: crear. `RutaSchema`, `crearMatriz(json)` (valida el esquema, los ids únicos y las rutas obligatorias) y las constantes `RUTA_HUMANO`/`RUTA_URGENTE`. Es puro: el JSON entra por parámetro.
- `src/domain/tipos-sitio.ts`: crear. `IDS_TIPO_SITIO` (enum), separado de `sitios.ts` para que `rutas` no dependa del cálculo de distancias.
- `src/domain/matriz.ts`: crear. Instancia `MATRIZ = crearMatriz(rutasJson)` (falla al arrancar si el JSON está mal).
- `src/domain/clasificacion.ts`: crear. Tipos `Clasificacion`, `Confianza`, `Modo`, `PreguntaRespondida`, puerto `Clasificador` y `MAX_PREGUNTAS = 2`.
- `src/domain/clasificador-sin-ia.ts`: crear. `normalizar` y `clasificarSinIA(matriz, texto, modo)`.
- `src/domain/orientar.ts`: crear. `orientar({texto, respuestas}, {clasificador, matriz, reloj})` → `Resultado`.
- `src/server/ia.ts`: crear (`server-only`). Cliente de Claude, `iaDisponible()`, `describirError()`.
- `src/server/clasificador-claude.ts`: crear (`server-only`). Esquema Zod con un enum de ids, prompt del sistema cacheable, `fallbacks: "default"` y un respaldo `clasificadorConRespaldo(principal, matriz, log)`.
- `src/app/api/orientar/route.ts`: crear. Validación Zod → `orientar` → JSON.
- Pruebas: `*.test.ts` junto a cada módulo de `src/domain/` y `src/app/api/orientar/route.test.ts`.
- Se borra `src/domain/salud.test.ts`.

## Casos borde y fallos
- `respuestas.length`: 0, 1 → se puede preguntar; 2 → no; 3 → 400.
- Texto de 2 / 3 / 2000 / 2001 caracteres (tras `trim`); cuerpo no JSON; `respuestas` no es un arreglo.
- `ruta_id` = `"ninguna"`, inexistente u `orientacion_humana` devuelto por el modelo.
- Urgente con pregunta pendiente; urgente sin ruta; ruta marcada `urgente` en la matriz con confianza alta.
- La IA lanza un error, rechaza (`refusal`) o devuelve una salida sin formato → `respaldo`; el log no contiene el relato.
- Palabras clave: tildes y mayúsculas, empate, cero coincidencias, violencia presente junto a otra ruta.
- Matriz: id duplicado, falta una ruta obligatoria, campo inválido → error con el campo exacto.

## Rollback / Compatibilidad
- El contrato público nuevo es `POST /api/orientar` (`{texto, respuestas[]}` → `Resultado`). Es igual al de la referencia, así que `scripts/evaluar.mts` sigue sirviendo. No toca datos persistentes. Rollback: revertir el commit.

## Criterios de aceptación (literales del spec)
- **CA1** DADO un clasificador que devuelve `ruta_id = "arriendo_vivienda"` CUANDO se orienta ENTONCES la autoridad y las normas del resultado son exactamente las de `rutas.json`.
- **CA2** DADO un clasificador que devuelve un `ruta_id` que no existe CUANDO se orienta ENTONCES el resultado es `orientacion_humana` con `derivado = true`.
- **CA3** DADO el esquema de salida de la IA ENTONCES `ruta_id` solo admite los ids de la matriz (sin `orientacion_humana`) y `"ninguna"`.
- **CA4** DADO `urgente = true` y una pregunta pendiente CUANDO se orienta ENTONCES el resultado es `ruta` (no `pregunta`) y `urgente = true`.
- **CA5** DADO `urgente = true` y `ruta_id = "ninguna"` ENTONCES la ruta es `orientacion_humana`, con `derivado = true` y `urgente = true`.
- **CA6** DADO el texto "mi pareja me pegó anoche" en modo sin IA ENTONCES la ruta es `violencia_familiar` y `urgente = true`.
- **CA7** DADO 0 respuestas y una pregunta aclaratoria ENTONCES el resultado es `pregunta`.
- **CA8** DADO 2 respuestas y una pregunta aclaratoria ENTONCES el resultado no es `pregunta`.
- **CA9** DADO 1 respuesta y una pregunta aclaratoria ENTONCES el resultado es `pregunta`.
- **CA10** DADO confianza `baja` con una ruta válida ENTONCES la ruta es `orientacion_humana` con `derivado = true`.
- **CA11** DADO `ruta_id = "ninguna"` sin urgencia ENTONCES `derivado = true`.
- **CA12** DADO confianza `alta` y una ruta válida ENTONCES `derivado = false` y la ruta es la elegida.
- **CA13** DADO que la IA lanza un error CUANDO se clasifica ENTONCES el modo es `respaldo` y hay resultado.
- **CA14** DADO un texto que puntúa igual en dos rutas en modo sin IA ENTONCES la confianza es `baja`.
- **CA15** DADO un texto con tildes y mayúsculas ("ARRIÉNDO") ENTONCES normaliza igual que sin tildes.
- **CA16** DADO que la IA falla ENTONCES el log no contiene el relato.
- **CA17** DADO un cuerpo no JSON → 400; un texto de 2 caracteres → 400; 3 respuestas → 400.

## Pasos
- [ ] 1. T1.1 Rojo: pruebas de `crearMatriz` (válida, id duplicado, falta una obligatoria, campo inválido) → Verde: `rutas.ts`, `tipos-sitio.ts`, `matriz.ts`, `rutas.json`.
- [ ] 2. T1.2 Rojo: CA6, CA14, CA15 y cero coincidencias → Verde: `clasificador-sin-ia.ts`.
- [ ] 3. T1.3 Rojo: CA1, CA2, CA4, CA5, CA7 a CA12 con un `Clasificador` fake y un reloj fijo → Verde: `orientar.ts`.
- [ ] 4. T1.4 Rojo: CA3 (esquema), CA13, CA16 con un principal fake que lanza error y un log espía → Verde: `server/ia.ts` y `server/clasificador-claude.ts`.
- [ ] 5. T1.5 Rojo: CA17 y un caso feliz llamando al `POST` exportado → Verde: `route.ts`.
- [ ] 6. Verificar: `tsc`, `lint`, `test`, `build`; `qa-auditor` + `security-reviewer` sobre el diff; actualizar `tasks.md`.

## Decisiones
- 2026-12-12 Dominio puro con la matriz y el clasificador inyectados (la referencia importaba módulos globales) — lo exigen los perfiles y la constitución §2, y permite probar sin red.
- 2026-12-12 Se aplaza a T5.4 la validación "toda `plantilla` referida existe", porque las plantillas llegan en la Fase 5.
- 2026-12-12 `ms` (tiempo de respuesta) se calcula con el reloj inyectado, no con `Date.now()` dentro del dominio.
