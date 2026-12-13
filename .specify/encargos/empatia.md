# Encargo: empatia (frase de acogida por ruta, audífonos y título discreto)
Rama: `agent/empatia` · Nivel: Medio · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
En los casos de violencia, la persona debe sentirse escuchada antes de leer qué hacer, sin que eso retrase la ayuda. Y nada en la pestaña del navegador debe delatar el tema.

## Contexto
- Las rutas tienen el campo opcional `mensaje_empatico` (esquema en `src/domain/rutas.ts`, público en `src/domain/respuesta-publica.ts`). **Ninguna ruta lo tiene lleno todavía**; el orquestador lo llenará en `rutas.json` con textos que revisa el abogado. Usted no edite `rutas.json`.
- `src/components/cartilla/PantallaUrgente.tsx` muestra hoy `URGENTE.acogida` (de `src/components/contenido-fijo.ts`) en el h1 que recibe el foco, luego el botón del 123, "Léamelo", líneas, la ruta.
- Lectura en voz alta: `textoParaLeer(ruta)` en `src/domain/voz.ts` (con pruebas en `voz.test.ts`).
- Pautas de la frase (diseño informado por el trauma): creerle, no culpar, dar opciones, tono cálido, máximo dos frases cortas, no suponer género, no prometer resultados.

## Archivos que puede tocar
- `src/components/cartilla/PantallaUrgente.tsx` y su prueba.
- `src/components/contenido-fijo.ts` (textos nuevos) y su prueba.
- `src/domain/voz.ts` y `src/domain/voz.test.ts`.
- `src/app/layout.tsx`: **solo** `metadata.title` y `metadata.description`.

## Criterios de aceptación
1. DADO una ruta urgente con `mensaje_empatico` CUANDO se muestra ENTONCES el h1 de acogida (que recibe el foco) muestra ese mensaje; sin `mensaje_empatico`, muestra `URGENTE.acogida` como hoy. Las pruebas actuales de `PantallaUrgente.test.tsx` siguen en verde (el primer interactivo de main sigue siendo `tel:123`, y el 123 se ve sin bajar).
2. DADO una pantalla urgente CUANDO se muestra ENTONCES, junto a "Léamelo", aparece "Si alguien puede oír, use audífonos." (texto en `contenido-fijo.ts`). La voz nunca arranca sola.
3. DADO una ruta con `mensaje_empatico` CUANDO se llama `textoParaLeer(ruta)` ENTONCES el texto **empieza** por esa frase y luego sigue como hoy; sin la frase, igual que hoy.
4. DADO cualquier página CUANDO se mira la pestaña ENTONCES el título es exactamente "Compi" y la descripción no contiene "justicia", "violencia", "denuncia" ni "protección" (prueba sobre el objeto `metadata` exportado). Mantenga `referrer: "no-referrer"` y `other: { "text-scale": "scale" }`.
5. `npm run legibilidad` y `texto.test.ts` siguen en verde con los textos nuevos.
