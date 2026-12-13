# Encargo: accesibilidad (revisión rápida WCAG 2.2 AA)
Rama: `agent/accesibilidad` · Nivel: Medio · Lea antes `.specify/encargos/LEEME.md`.
**Empieza cuando el orquestador lo indique** (sobre la base ya integrada con los demás encargos), para no chocar con ellos.

## Objetivo
Que Compi se pueda usar con lector de pantalla, con letra grande y en pantallas pequeñas.

## Archivos que puede tocar
- `src/app/globals.css`.
- `src/components/Orientador.tsx`: solo la región de estado (`role="status"`).
- Componentes de `src/components/cartilla/` **solo** para atributos de accesibilidad (`aria-*`, `alt`, etiquetas) y clases; ningún cambio de lógica.
- Pruebas de componente nuevas.
- `docs/prueba-accesibilidad.md` (crear): lista para la prueba manual con VoiceOver y TalkBack.

## Criterios de aceptación
1. DADO una pantalla de 320 px de ancho CUANDO se recorren inicio, pregunta, tarjeta, urgente y remisión ENTONCES no hay desplazamiento horizontal (revise anchos fijos, `min-width`, textos largos sin `overflow-wrap`); documente cómo lo verificó.
2. DADO el texto al 200 % (ajuste de letra al máximo + zoom) CUANDO se recorre ENTONCES nada se corta ni se superpone.
3. DADO navegación con teclado CUANDO un elemento recibe foco ENTONCES el indicador es visible, de al menos 2 px, con contraste ≥ 3:1 frente al fondo en tema claro, oscuro y alto contraste (`:focus-visible`).
4. DADO que la persona envía su relato CUANDO carga y CUANDO llega la ruta ENTONCES una sola región `role="status"` anuncia "Buscando a dónde ir…" y luego "Su ruta está lista", sin mover el foco (las pruebas actuales de foco al h1 siguen en verde).
5. DADO cualquier botón o enlace CUANDO solo tiene ícono ENTONCES tiene nombre accesible (prueba que recorre `getAllByRole("button")` y `link` y exige nombre no vacío en cada pantalla).
6. `docs/prueba-accesibilidad.md` lista los pasos para probar las 5 pantallas con VoiceOver (iPhone) y TalkBack (Android), en lenguaje claro.
