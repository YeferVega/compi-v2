# Encargo: tarjeta ("Entendimos que su caso es…" y la puerta)
Rama: `agent/tarjeta` · Nivel: Medio · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
Que la persona vea, arriba de la tarjeta, **qué entendimos** y **a qué puerta ir**, y que pueda corregir si no es su caso. Así la orientación explica su razonamiento.

## Contexto
- `src/components/cartilla/PantallaTarjeta.tsx` arma la tarjeta normal. El h1 con la autoridad recibe el foco (prueba en `src/components/Orientador.test.tsx`).
- La ruta pública ya trae `problema`, `puerta`, `puertas_alternativas`, `por_que`, `normas`, `fecha_revision?` (vea `src/domain/respuesta-publica.ts`). Nombres de puertas: `ETIQUETA_PUERTA` en `src/domain/puertas.ts`.
- Textos fijos de interfaz: `src/components/contenido-fijo.ts` (**no lo edite**: lo tiene otro encargo). Ponga sus textos nuevos en un archivo nuevo `src/components/cartilla/textos-tarjeta.ts`.

## Archivos que puede tocar
- `src/components/cartilla/PantallaTarjeta.tsx`: **solo la parte superior** (antes del primer bloque de pasos) y el bloque "Por qué". No toque el pie (otro encargo inserta ahí un botón).
- `src/components/cartilla/textos-tarjeta.ts` (crear).
- `src/components/cartilla/PantallaTarjeta.test.tsx`: agregar pruebas, sin cambiar las existentes.

## Criterios de aceptación
1. DADO una tarjeta normal CUANDO se muestra ENTONCES antes del h1 aparece "Entendimos que su caso es: {ruta.problema}" y una etiqueta "Puerta: {ETIQUETA_PUERTA[ruta.puerta]}"; el h1 con la autoridad **sigue recibiendo el foco** y sigue siendo el primer encabezado.
2. DADO `puertas_alternativas` no vacío CUANDO se muestra ENTONCES dice "También puede ir a: …" con sus etiquetas.
3. DADO la tarjeta CUANDO la persona toca "¿No es su caso? Cuéntelo otra vez" ENTONCES vuelve al inicio (use la misma acción que "Consultar otro problema"); y hay un enlace o botón "Hable con una persona" que lleva a la ruta de derivación ya existente (reutilice lo que use la pantalla para `orientacion_humana`; si no hay forma sin tocar otros archivos, anótelo en el informe).
4. DADO `fecha_revision` CUANDO existe ENTONCES el bloque "Por qué" termina con "Información revisada el {fecha en formato 13 de diciembre de 2026}"; si no existe, no se muestra nada nuevo (sigue el aviso "Ruta en revisión" que ya existe para `validado: false`). El formateo de fecha va en una función pura probada (sin `new Date()` del reloj: solo parsear el texto AAAA-MM-DD).
5. Todo texto nuevo sale de la ruta o de `textos-tarjeta.ts` (R1): una prueba verifica que "RESUMEN-DEL-MODELO" sigue sin aparecer.
6. No en urgencia ni en derivación: este encabezado es solo de la tarjeta normal.
