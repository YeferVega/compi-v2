# Encargo: guardar (enlace fijo, QR, impresión y WhatsApp)
Rama: `agent/guardar` · Nivel: Alto (página pública nueva, discreción en violencia) · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
La persona puede llevarse su ruta para consultarla después o mostrarla en la entidad, sin repetir la conversación: enlace corto, código QR, hoja para imprimir o guardar en PDF, y WhatsApp. Lo que se guarda es **la ruta general**, nunca lo que la persona contó.

## Contexto
- Rutas: `src/data/rutas.json` + `crearMatriz` en `src/domain/rutas.ts`. Ruta pública: `src/domain/respuesta-publica.ts` (`RutaPublica`, `aRespuestaPublica`).
- Tarjeta: `src/components/cartilla/PantallaTarjeta.tsx` (pie con "Consultar otro problema"). Estilos de botones: `claseBoton` en `src/components/cartilla/boton.ts`. Pictogramas: `src/components/cartilla/Pictograma.tsx`.
- Salida rápida: `registrarAlSalir` en `src/components/cartilla/salir.ts` (si su componente guarda algo en memoria, regístrelo para borrarlo).

## Archivos que puede tocar
- `src/domain/codigos-ruta.ts` + prueba (crear): tabla fija `id de ruta → código corto` y viceversa.
- `src/domain/texto-compartir.ts` + prueba (crear): arma el texto de WhatsApp y de la versión discreta **solo** con campos de la ruta.
- `src/app/r/[codigo]/page.tsx` (crear): Server Component que muestra la ruta por su código (lea la guía de rutas dinámicas y `generateStaticParams` / `params` como Promise en `node_modules/next/dist/docs/`). Código desconocido → `notFound()`.
- `src/components/cartilla/GuardarRuta.tsx` + prueba (crear): botones "Copiar enlace", "Ver código QR", "Imprimir o guardar en PDF", "Enviar por WhatsApp"; prop `discreto?: boolean`.
- Estilos de impresión: un archivo nuevo `src/app/imprimir.css` importado desde `src/app/r/[codigo]/page.tsx` (no toque `globals.css`).
- `package.json` / `package-lock.json`: **solo** agregar `qrcode` y `@types/qrcode` (`npm install qrcode` y `npm install -D @types/qrcode`).
- `src/components/cartilla/PantallaTarjeta.tsx`: **solo** insertar `<GuardarRuta ruta={ruta} />` en el pie, antes de "Consultar otro problema". No toque `PantallaUrgente.tsx` (el orquestador inserta la versión discreta allí).

## Criterios de aceptación
1. DADO la tabla de códigos CUANDO se prueba ENTONCES cada ruta tiene un código único de 2 a 4 caracteres en minúscula y números, el mapeo es biyectivo, y **ningún código ni la URL `/r/<código>` contiene** "violencia", "familia", "delito", "denuncia", "alimentos" ni otra palabra del id.
2. DADO `/r/<código válido>` CUANDO se abre ENTONCES muestra a dónde ir, la puerta, pasos, qué llevar, norma con enlace, `fecha_revision` si existe y el aviso de orientación; el `<title>` es "Compi"; **no** tiene ningún campo de texto ni relato. Código inválido → 404.
3. DADO "Ver código QR" CUANDO se toca ENTONCES se genera **en el navegador** (librería `qrcode`, sin llamar a ningún servidor) un QR de la URL absoluta `/r/<código>`, con el enlace **escrito al lado** y `alt`/etiqueta para lectores de pantalla ("Código QR para abrir su ruta en otro teléfono").
4. DADO "Enviar por WhatsApp" CUANDO se toca ENTONCES abre `https://wa.me/?text=…` con texto armado solo con datos de la ruta + el enlace (prueba: el texto no contiene nada fuera de la ruta).
5. DADO "Imprimir o guardar en PDF" CUANDO se toca ENTONCES llama `window.print()` en la página `/r/<código>` (si se toca en la tarjeta, primero navega allí); la hoja impresa cabe en una página y oculta botones y encabezados no necesarios.
6. DADO `discreto` CUANDO se muestra ENTONCES el título es "Datos de contacto", el texto solo trae la autoridad, la línea 155 y el 123, **sin** las palabras violencia, protección, agresor ni denuncia; antes de copiar, enviar o imprimir aparece el aviso "Si alguien más usa este teléfono, puede ver lo que guarde." y se pide confirmar.
7. Nada se escribe en `localStorage`, `sessionStorage` ni cookies (prueba con almacén falso como en `tests/almacen-falso.ts`).
