# Encargo: evaluacion (set de casos y medición de precisión)
Rama: `agent/evaluacion` · Nivel: Medio · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
Medir qué tan bien orienta Compi: porcentaje de casos que llegan a la ruta y a la **puerta** (autoridad) correctas, 100 % de urgencias detectadas y tiempo de respuesta. Hoy `package.json` tiene `"evaluar": "node scripts/evaluar.mts"` pero el script no existe.

## Contexto que ya existe
- `src/domain/puertas.ts`: `PUERTAS_PRINCIPALES` (comisaria, inspeccion, centro_conciliacion, conciliador_equidad, juez_paz, juez), `PUERTAS` (+ fiscalia, sic, otra) y `ETIQUETA_PUERTA`.
- `src/data/rutas.json`: 8 rutas, cada una con `puerta` y `puertas_alternativas`. Ids: arriendo_vivienda, deuda_me_deben, alimentos, convivencia_vecinos, violencia_familiar, consumidor_garantia, posible_delito, orientacion_humana.
- `POST /api/orientar` recibe `{ texto, respuestas: [{ pregunta, respuesta }] }` (máx. 2 respuestas) y devuelve `{ tipo: "pregunta", pregunta, … }` o `{ tipo: "ruta", ruta: { id, puerta, … }, urgente, derivado, ms, modo }`. Vea `src/app/api/orientar/route.ts` y `src/domain/respuesta-publica.ts`.
- Referencia de formato (40 casos y un evaluador por HTTP): `C:/Users/jeff4/AppData/Local/Temp/claude/s/576228751921/scratchpad/ref-cartilla/evaluacion/casos.csv` y `.../scripts/evaluar.mts`. Sus ids de ruta pueden diferir: adáptelos a los 8 de arriba.

## Archivos que puede crear o tocar (solo estos)
- `evaluacion/casos.csv` (crear)
- `src/domain/evaluacion.ts` y `src/domain/evaluacion.test.ts` (crear): lógica pura.
- `scripts/evaluar.mts` (crear): solo E/S (leer CSV, llamar HTTP, escribir informe).
- `package.json`: solo si el script necesita `tsx` como en `"legibilidad"` (`tsx --conditions=react-server …`).

## Criterios de aceptación
1. DADO `evaluacion/casos.csv` CUANDO se lee ENTONCES tiene **al menos 60 casos** sintéticos (sin nombres ni datos reales), con columnas `caso,ruta_esperada,puerta_esperada,urgente,respuesta_si_pregunta,grupo`; **cada una de las 6 puertas principales tiene al menos 6 casos** (cuente principal o alternativa válida según la ruta); hay al menos 6 urgentes y al menos 4 que deben ir a `orientacion_humana`. Lenguaje cotidiano, con coloquialismos y errores de ortografía reales ("me deven", "el arendador").
2. DADO un caso CUANDO se evalúa ENTONCES es **acierto de puerta** si la `puerta` devuelta es `puerta_esperada` o una de sus `puertas_alternativas` aceptadas por la ruta esperada; **acierto de ruta** si el id coincide; un caso urgente solo acierta si `urgente === true`.
3. DADO que la API pregunta CUANDO el evaluador responde ENTONCES usa `respuesta_si_pregunta` (o "No sé" si está vacía), nunca más de 2 veces; el tiempo total por caso incluye las preguntas.
4. DADO el resultado CUANDO termina ENTONCES escribe `evaluacion/resultados.md` con: % ruta, % puerta, % urgencias, % derivaciones correctas, tiempo medio y p95, tabla por puerta y **matriz de confusión por puerta**, y la lista de fallos (caso, esperado, obtenido). Imprime un resumen corto en consola (`process.stdout.write`, no `console.log` dentro de `src/`).
5. DADO `npm run evaluar -- http://localhost:3000` CUANDO la API responde 429 ENTONCES espera y reintenta (sin contar la espera en el tiempo), máximo 3 veces.
6. Las funciones puras (`leerCsv`, `calificar`, `resumir`, `matrizConfusion`, `aMarkdown`) están en `src/domain/evaluacion.ts` con pruebas en `evaluacion.test.ts` usando datos falsos, **sin red**.

## Fuera de alcance
No ejecute la evaluación contra la API real (cuesta dinero); la corre el orquestador. No edite `rutas.json` ni el clasificador.
