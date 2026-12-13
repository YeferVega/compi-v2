# Encargo: sin-conexion (funciona con mala o ninguna señal)
Rama: `agent/sin-conexion` · Nivel: Alto (service worker y caché) · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
Muchas personas tienen datos limitados o mala señal. Compi debe poder instalarse en el teléfono y, sin internet, seguir orientando con el clasificador por palabras clave, avisando que el resultado es aproximado.

## Contexto
- Clasificador sin IA, puro: `src/domain/clasificador-sin-ia.ts` (con pruebas). `src/domain/orientar.ts` ya cae a palabras clave si la IA falla, pero eso pasa **en el servidor**: sin red la petición ni llega.
- `src/components/Orientador.tsx` hace `fetch("/api/orientar")` y maneja errores con un mensaje. La matriz es `src/data/rutas.json` (se puede importar en el cliente: no tiene secretos).
- Lea en `node_modules/next/dist/docs/` la guía de PWA / manifest / service worker de esta versión de Next antes de escribir código.

## Archivos que puede tocar
- `src/app/manifest.ts` (crear), íconos en `public/` (crear, simples).
- `public/sw.js` (crear) y un componente cliente `src/components/RegistrarSW.tsx` (crear).
- `src/domain/orientar-local.ts` + prueba (crear): orientación local pura con la matriz y el clasificador sin IA, que devuelve la misma forma que `aRespuestaPublica` con `modo: "sin_conexion"` (si el tipo `modo` no lo admite, use `"palabras"` y anótelo).
- `src/components/Orientador.tsx`: **solo** la rama de error de red del envío (cuando `fetch` lanza `TypeError` o `navigator.onLine === false`). El archivo `src/app/layout.tsx` **no** lo toque: deje en el informe la línea exacta para montar `<RegistrarSW />` y el orquestador la agrega.
- Pruebas nuevas en `src/components/Orientador.test.tsx` (agregar, no cambiar las existentes).

## Criterios de aceptación
1. DADO sin red (fetch lanza `TypeError`) CUANDO la persona envía "el vecino pone música hasta las 3 de la mañana" ENTONCES ve la tarjeta de `convivencia_vecinos` con el aviso visible "Sin conexión: este resultado es aproximado. Si tiene dudas, hable con una persona."
2. DADO sin red CUANDO envía un relato de violencia ("mi pareja me pega") ENTONCES ve la **pantalla urgente** con el 123, igual que con red.
3. DADO sin red y un relato que no coincide CUANDO se envía ENTONCES va a "Habla con una persona" (derivación), nunca a una ruta inventada.
4. DADO un error del servidor (500, 429, 400) CUANDO hay red ENTONCES el comportamiento actual **no cambia** (las pruebas existentes siguen en verde).
5. El service worker guarda la estructura de la app (HTML, JS, CSS, íconos) para que abra sin red; **nunca** guarda respuestas de `/api/*` (ni `orientar`, ni `transcribir`, ni `voz`, ni `faq`): R6. Esto se verifica en el código de `sw.js` con una lista explícita y se documenta en el informe.
6. El manifest tiene `name: "Compi"`, `short_name: "Compi"`, sin palabras como justicia o violencia (discreción), `display: "standalone"`, colores del tema.
7. Sin red la voz cae al teclado (ya existe): no lo rompa.
