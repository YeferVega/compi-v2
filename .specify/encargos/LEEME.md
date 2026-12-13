# Encargos: reglas comunes (léalas antes de su encargo)

Usted es un agente de desarrollo. Trabaja en **un worktree propio** en la rama `agent/<encargo>`. El orquestador revisará su rama e integrará; usted **no** hace merge, push ni despliegue.

## Proyecto
Compi: web app gratuita que dice a una persona en Colombia **a qué autoridad acudir** con un conflicto cotidiano contado con sus palabras (texto o voz). Stack: Next.js 16 (App Router, ojo: lea `node_modules/next/dist/docs/` antes de usar una API de Next), React 19, TypeScript estricto, Zod 4, Vitest 4 + Testing Library, Tailwind 4.

## Reglas que no se negocian (citas literales de AGENTS.md y la constitución)
- "La autoridad, la norma y los pasos salen siempre de la matriz de rutas validada (`src/data/rutas.json`), nunca del modelo; ante duda o urgencia, se deriva a una persona."
- "El modelo solo elige un `ruta_id` de un enum cerrado; nunca nombra autoridades, plazos ni normas." (R1)
- "Urgencia (violencia, riesgo) → derivación inmediata sin preguntas; confianza baja o 2 preguntas agotadas → 'Habla con una persona'."
- "No se guarda ni se registra lo que la persona escribe o dice (Ley 1581 de 2012); los logs solo llevan el tipo de error." (R6) Nada en `localStorage`, cookies ni servidor con el relato.
- "Secretos solo en variables de entorno del servidor; nunca `NEXT_PUBLIC_*` para claves." No lea ni edite `.env*`.
- Textos de interfaz en español, trato de **"usted"**, lenguaje claro (`docs/guia-lenguaje-claro.md`): frases cortas, palabras cotidianas. `npm run legibilidad` debe seguir en verde.
- Arquitectura: `src/domain/` es puro (sin React, SDK, red ni `Date.now()`/`Math.random()`); `src/server/` lleva `server-only`; `src/app/` son rutas finas; componentes cliente en `src/components/`.
- Prohibido `any`, `@ts-ignore`, `@ts-nocheck`, `console.log` en `src/`.
- No mencione en código, pruebas, commits ni documentos ningún evento, concurso o evaluación externa: Compi es un software para la ciudadanía.

## Cómo trabajar (TDD)
1. Escriba primero la prueba que falla (rojo), luego lo mínimo para pasarla (verde).
2. **No debilite ni borre pruebas existentes.** Si una prueba vieja choca con su encargo, deténgase y explíquelo en su informe.
3. Toque **solo** los archivos que su encargo le asigna. Si necesita otro, anótelo en el informe en vez de editarlo.
4. Antes de terminar, todo en verde:
   ```
   npx tsc --noEmit
   npm run lint
   npm test
   npm run build
   npm run legibilidad
   ```
5. Commits atómicos en Conventional Commits en español (`feat(tarjeta): …`), terminando con una línea en blanco y su firma de coautor si su herramienta la agrega.
6. Al final escriba `INFORME.md` en la raíz del worktree **sin commitearlo**: qué hizo, qué pruebas agregó, qué no pudo verificar.
