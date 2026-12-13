# Encargo: redactor (borradores de documentos, sin IA)
Rama: `agent/redactor` · Nivel: Alto (datos personales en el teléfono, documento para una autoridad) · Lea antes `.specify/encargos/LEEME.md`.

## Objetivo
Ayudar a la persona a escribir el borrador del documento que su ruta sugiere: derecho de petición, reclamo por garantía o solicitud de conciliación. La persona llena unos campos y el documento se arma **en el teléfono**, sin IA y sin enviar sus datos a ningún servidor. Siempre con el aviso de que un abogado o un consultorio jurídico gratuito lo revise antes de entregarlo.

## Contexto
- Las rutas ya traen `plantilla` (`src/data/rutas.json`): `solicitud_conciliacion` (arriendo, deudas, alimentos), `reclamo_garantia` (consumidor) y `derecho_peticion` (orientación con una persona). Ruta pública: `src/domain/respuesta-publica.ts`.
- La referencia tiene plantillas y un redactor que **sí usaba IA**. Úselos solo como guía de contenido, no copie la llamada a la IA:
  - `C:/Users/jeff4/AppData/Local/Temp/claude/s/576228751921/scratchpad/ref-cartilla/src/data/plantillas.json`
  - `.../ref-cartilla/src/lib/plantillas.ts`
  - `.../ref-cartilla/src/components/Redactor.tsx`
- Salida rápida: `registrarAlSalir` en `src/components/cartilla/salir.ts` (borra lo registrado al salir).
- Estilos: `claseBoton` en `src/components/cartilla/boton.ts`, `Pictograma`, `Desplegable` en `src/components/cartilla/`.

## Archivos que puede crear o tocar (solo estos)
- `src/data/plantillas.json` (crear): las 3 plantillas, cada una con `id`, `titulo`, `para_que`, `campos[]` (`id`, `etiqueta`, `ayuda`, `tipo`: texto | texto_largo | fecha, `obligatorio`) y `cuerpo` con marcadores `{{campo}}`. Todas con `validada: false`.
- `src/domain/plantillas.ts` + prueba (crear): esquema Zod, `crearCatalogo(json)` que falla con detalle si hay un marcador sin campo o un campo sin usar, y `armarDocumento(plantilla, valores)` **pura**.
- `src/components/cartilla/Redactor.tsx` + prueba (crear): recibe `ruta: RutaPublica`; si la ruta no tiene `plantilla`, no muestra nada.
- `src/components/cartilla/textos-redactor.ts` (crear): textos fijos del redactor.
- `src/app/imprimir-borrador.css` (crear), si lo necesita para imprimir.
- **No toque** `PantallaTarjeta.tsx`: el orquestador inserta `<Redactor ruta={ruta} />` al integrar. Deje en su informe la línea exacta y dónde va (después de "Qué llevar").

## Criterios de aceptación
1. DADO el catálogo CUANDO se valida ENTONCES las 3 plantillas cargan; un marcador `{{x}}` sin campo `x`, o un campo que el cuerpo no usa, hace fallar `crearCatalogo` con el id de la plantilla y el campo.
2. DADO valores completos CUANDO se llama `armarDocumento` ENTONCES reemplaza todos los marcadores y devuelve el texto. Si falta un obligatorio, devuelve `{ ok: false, faltan: [...] }` y no arma nada. No agrega texto que no venga de la plantilla o de lo que escribió la persona.
3. DADO una tarjeta con plantilla CUANDO la persona abre "Escribir el documento" ENTONCES **primero** ve el aviso: "Compi le ayuda a escribir un borrador. No es asesoría jurídica. Antes de entregarlo, pida que lo revise un abogado o un consultorio jurídico gratuito." Además, el enlace "Dónde le ayudan gratis" lleva a consultorios jurídicos, Casas de Justicia y personerías, reutilizando los textos o sitios que ya existan.
4. DADO el borrador armado CUANDO la persona quiere copiar, descargar o imprimir ENTONCES los tres botones están **desactivados** hasta que marque "Entiendo que es un borrador y que debo revisarlo con un abogado o un profesional".
5. DADO la descarga (archivo `.txt`, creado con `Blob` en el navegador) o la impresión ENTONCES la primera hoja, aparte, dice: "Borrador hecho con Compi. Revíselo con un abogado antes de entregarlo. Quite esta hoja antes de entregar el documento." El aviso **nunca** va dentro del texto del documento.
6. DADO que la plantilla tiene `validada: false` CUANDO se muestra ENTONCES dice "Modelo en revisión jurídica".
7. **Privacidad (R6):** los valores viven solo en el estado de React. Nada va a `localStorage`, `sessionStorage`, cookies ni `fetch`; la prueba lo verifica con un almacén falso (`tests/almacen-falso.ts`) y un `fetch` espía. Al usar "Salir rápido" (`registrarAlSalir`) se borran los valores y el borrador.
8. Textos en "usted" y lenguaje claro: `npm run legibilidad` sigue en verde, y una prueba aplica la meta de legibilidad (vea `src/domain/legibilidad.ts`) a `para_que`, `etiqueta` y `ayuda` de cada plantilla.
9. Accesible: cada campo tiene `label` y su ayuda está asociada con `aria-describedby`; los errores se anuncian con `role="alert"`; los botones tienen al menos 44 px.
