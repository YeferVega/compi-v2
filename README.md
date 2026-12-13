# Compi · ¿A qué puerta toco?

**Compi le dice a cualquier persona en Colombia a qué autoridad acudir con un problema cotidiano, contado con sus propias palabras, por texto o por voz. Es gratis, funciona en celulares sencillos y no guarda lo que la persona cuenta.**

🔗 **Pruébela:** https://compi-v2.vercel.app

> Compi orienta; no da asesoría jurídica. Las rutas, las plantillas y los textos de acogida están en revisión jurídica y así lo dicen en pantalla.

---

## 1. El problema

Cuando alguien tiene un conflicto, como un arriendo que no le devuelven, una deuda, la cuota de alimentos, un vecino o un producto dañado, la primera barrera no es la ley: es **saber a qué puerta tocar**. La persona va a la entidad equivocada, pierde días de trabajo, paga transporte y muchas veces se rinde.

Las más afectadas son las personas que leen con dificultad, que usan un celular de gama baja con poco internet, que están asustadas o que viven situaciones de violencia en casa.

## 2. Qué hace Compi

1. **La persona cuenta su problema como le salga:** "el man del apartamento no me devuelve la plata del depósito". Lo puede escribir, dictar o tocar una situación con dibujo.
2. **Compi entiende y, si duda, pregunta**, como máximo 2 veces.
3. **Muestra una tarjeta clara:**
   - *Entendimos que su caso es…* y la **puerta** a la que debe ir.
   - Qué llevar y qué hacer, paso a paso.
   - Si conviene conciliar antes de demandar.
   - Por qué, y la norma que lo respalda.
   - Dónde le ayudan gratis.
4. **La persona se lleva su ruta:** la puede guardar con enlace corto, QR, hoja para imprimir o PDF, o mandarla por WhatsApp.
5. **Si el caso es grave, no pregunta nada.** Ante violencia o riesgo, muestra de inmediato el **123** y las líneas de ayuda. Usa un título neutro en la pestaña y tiene un botón de **salida rápida** en todas las pantallas.

### Las puertas que cubre

| Puerta | Ejemplos |
|---|---|
| Comisaría de Familia | Violencia en casa, cuota de alimentos |
| Inspección de Policía | Ruido, linderos, convivencia |
| Centro de conciliación | Arriendo, deudas, alimentos por acuerdo |
| Conciliador en equidad | Deudas pequeñas, problemas entre vecinos |
| Juez de paz | Conflictos comunitarios (alternativa, en revisión) |
| Juez | Cuando no hay acuerdo |
| Fiscalía · Superintendencia de Industria y Comercio | Delitos · Garantías y consumo |

Cuando el caso no encaja o la duda es grande, Compi **no adivina**: deriva a una persona, como un consultorio jurídico gratuito, una Casa de Justicia o la personería.

## 3. Por qué se puede confiar en la respuesta

La regla central de Compi es: **la autoridad, la norma y los pasos nunca los escribe la inteligencia artificial.**

```mermaid
flowchart LR
  A[Relato de la persona<br/>texto o voz] --> B[Claude elige<br/>UN id de ruta<br/>de una lista cerrada]
  B --> C{¿Urgente?}
  C -- sí --> U[Pantalla urgente<br/>123 primero]
  C -- no --> D{¿Confianza baja o<br/>2 preguntas agotadas?}
  D -- sí --> P[Hable con una persona]
  D -- no --> T[Tarjeta armada SOLO con<br/>rutas.json validado]
```

- **La IA solo clasifica.** El modelo devuelve un `ruta_id` de un enum cerrado, validado con Zod, y nada más. No puede inventar una entidad, un plazo ni una ley.
- **La respuesta sale de una matriz validada.** Todo lo que ve la persona sale de `src/data/rutas.json`, con su norma, su fuente oficial y su fecha de revisión.
- **Si la IA falla, Compi sigue funcionando.** Si la IA no responde, se agota el presupuesto o no hay internet, clasifica por palabras clave en el propio teléfono. La respuesta va marcada como aproximada.
- **El resto del relato no se usa.** Lo que diga la persona después de elegir la ruta no se muestra ni se guarda. El contenido de otras fuentes, como el glosario y los trámites de LegalApp, se cita como información relacionada y nunca reemplaza la ruta.
- **Normas vigentes.** Las normas de cada ruta se cruzaron con el Sistema Único de Información Normativa (SIDN) y los trámites con el SUIT, sin conectarse en vivo. El informe para el abogado está en [`docs/vigia-fuentes.md`](docs/vigia-fuentes.md).

## 4. Qué la hace distinta

| | |
|---|---|
| 🎙️ **Voz de ida y vuelta** | Se puede dictar el problema y escuchar la respuesta con "Léamelo". Antes de grabar se muestra el aviso de la Ley 1581. |
| 📶 **Funciona sin internet** | Se instala como app (PWA). Sin conexión orienta con la matriz guardada en el teléfono, y la urgencia también funciona. |
| 🛡️ **Pensada para quien vive violencia** | Título neutro ("Compi"), salida rápida, aviso para usar audífonos y una opción para guardar "Datos de contacto" que no delata el tema: sin enlace, sin QR y sin la palabra violencia. |
| 🔳 **Se lleva la ruta** | Enlace corto que no revela el tema (`/r/d5r`), QR generado en el teléfono, hoja para imprimir o PDF, y WhatsApp. |
| 📝 **Borrador de documento** | Derecho de petición, reclamo por garantía y solicitud de conciliación. Se arma en el teléfono, sin IA y sin enviar datos, con el aviso de revisarlo con un abogado en tres momentos. |
| 👁️ **Hecha para leer poco** | Interfaz tipo cartilla: una tarea por pantalla, pictogramas, letra grande ajustable, alto contraste y textos en "usted" verificados con el índice INFLESZ. |

## 5. Viabilidad y costo

- **Hospedaje gratis:** Vercel (plan Hobby) y Neon Postgres (plan gratuito).
- **Costo de IA bajo y con tope:**
  - Cada orientación cuesta del orden de 1 centavo de dólar con Claude Opus 5.5 en esfuerzo bajo, con las instrucciones en caché.
  - Hay un **presupuesto diario configurable** (`PRESUPUESTO_DIARIO_IA`). Si se agota, la app sigue funcionando por palabras clave.
- **Protección contra abuso:**
  - Límite de peticiones por IP en cada endpoint: 15 por minuto para orientar, 6 por minuto para transcribir.
  - Límites de tamaño y de tiempo.
  - Cabeceras de seguridad (CSP, HSTS, `no-referrer`, `X-Frame-Options`).
- **Fácil de mantener:**
  - Una ruta nueva es una entrada en `rutas.json`, validada por un esquema y por pruebas.
  - Las fuentes se revisan con un procedimiento documentado.
  - El contenido de LegalApp se carga por lotes: 924 ítems entre trámites, glosario y preguntas frecuentes.
- **Despliegue continuo:** cada cambio pasa por CI en GitHub Actions (lint, build, tipos, pruebas y lenguaje claro) y Vercel lo publica automáticamente.

## 6. Privacidad y seguridad

- **No se guarda ni se registra** el relato, el audio ni el documento. Los registros solo llevan el tipo de error (Ley 1581 de 2012).
- **Nada en el teléfono sin que la persona lo pida:** sin cookies, sin `localStorage` y sin analítica. Las preferencias de accesibilidad viven solo en memoria.
- **Base de datos de solo lectura:** la app usa un usuario de Postgres que no puede escribir. La carga de datos y las migraciones usan usuarios distintos.
- **Secretos solo en el servidor,** nunca en el navegador.
- **Revisión independiente:** cada funcionalidad sensible pasó por una auditoría de calidad y una de seguridad antes de integrarse. Así se encontró y corrigió que el modo discreto compartía un enlace que revelaba el tema.

## 7. Cómo se mide

**Resultado medido el 13-dic-2026 contra la app publicada,** con 70 casos y las 70 respuestas dadas por Claude:

| Medida | Resultado | Meta |
|---|---|---|
| Acierto de la puerta | **95,7 %** (67/70) | ≥ 85 % |
| Acierto de la ruta | **95,7 %** (67/70) | — |
| Urgencias detectadas | **100 %** (8/8) | 100 % |
| Derivaciones a una persona | **100 %** (7/7) | — |
| Tiempo por consulta | 4,9 s de media; 7,6 s en el 95 % de los casos | menos de 2 minutos hasta saber a dónde ir |

- **Los 3 fallos terminaron en "Hable con una persona",** nunca en una entidad equivocada.
- **Un cobro bancario** se deriva a propósito: le corresponde a la Superintendencia Financiera, no a la SIC.
- **Set de 70 casos en lenguaje cotidiano,** con errores de ortografía y modismos ("me debe un palo", "se hace el loco"): `evaluacion/casos.csv`. Hay casos para cada puerta, 8 urgencias y 7 derivaciones a una persona.
- **`npm run evaluar -- <url>`** mide el acierto por ruta y por puerta, la matriz de confusión, las urgencias y los tiempos. Espacia las llamadas para no superar el límite y avisa si alguna respuesta no vino de la IA. En ese caso la medición no es válida.
- **Las puertas cuentan si la tarjeta las muestra.** Una puerta se cuenta como acertada si la tarjeta se la muestra a la persona, sea la principal o una alternativa, por ejemplo un juez de paz para una deuda pequeña.

## 8. Arquitectura

| Capa | Qué hay |
|---|---|
| `src/domain/` | Lógica pura: orientación, matriz, puertas, límites, evaluación y plantillas. No importa frameworks ni red. |
| `src/server/` | Adaptadores `server-only`: Claude, OpenAI (voz), Postgres (Drizzle), límites HTTP. |
| `src/app/` | Next.js 16 (App Router): páginas y rutas API delgadas que validan con Zod. |
| `src/components/` | Interfaz cartilla (React 19, Tailwind 4). |
| `public/sw.js` | Service worker: guarda la interfaz y nunca guarda `/api/*`. |

**Endpoints:**
- `POST /api/orientar`
- `POST /api/transcribir`
- `GET /api/voz?ruta=`
- `GET /api/faq?q=`

**Stack:** Next.js 16 · TypeScript estricto · Zod · Vitest + Testing Library · Tailwind 4 · Neon Postgres + Drizzle · `@anthropic-ai/sdk` (Claude Opus 5.5) · OpenAI (`gpt-4o-transcribe`, `gpt-4o-mini-tts`) · Firecrawl (ingesta por lotes) · Vercel · GitHub Actions.

## 9. Calidad y forma de trabajo

- **Más de 650 pruebas automáticas**, que se escriben antes del código (TDD), y CI en cada cambio.
- **Triage de riesgo por tarea.** Lo de riesgo alto (endpoints, datos, privacidad) pasa por:
  1. un plan escrito con criterios DADO/CUANDO/ENTONCES y rollback;
  2. la aprobación del plan;
  3. TDD;
  4. las auditorías de calidad y seguridad.
- **Trabajo en paralelo aislado:** cada funcionalidad se construye en su propia rama y `git worktree`, y se integra de una en una con la suite completa en verde.
- **Barreras en el sistema, no en la buena voluntad:**
  - ESLint impide que la app importe la conexión de escritura.
  - Una prueba garantiza que el contenido externo nunca llega al prompt.
  - Hay una verificación automática de lenguaje claro.
- **Documentación viva:**
  - [`.specify/`](.specify/): principios, especificación, tareas y un plan por funcionalidad.
  - [`docs/plan-implementado.md`](docs/plan-implementado.md): la historia de decisiones.
  - [`docs/guia-lenguaje-claro.md`](docs/guia-lenguaje-claro.md): la guía de redacción.

## 10. Cómo correrlo

```bash
npm ci
cp .env.example .env.local   # ponga sus claves; sin claves, orienta por palabras clave
npm run dev                  # http://localhost:3000
```

| Comando | Para qué |
|---|---|
| `npm test` · `npm run typecheck` · `npm run lint` · `npm run build` | Verificación |
| `npm run legibilidad` | Lenguaje claro (INFLESZ) |
| `npm run evaluar -- https://compi-v2.vercel.app` | Acierto con los 70 casos (gasta créditos de IA) |
| `npm run db:migrar` · `npm run ingesta -- --escribir` | Base de datos y carga de LegalApp (usuarios con permisos de escritura) |

**Variables de entorno, solo en el servidor:**
- `DATABASE_URL`: usuario de solo lectura.
- `ANTHROPIC_API_KEY`.
- `OPENAI_API_KEY`, `OPENAI_STT_MODEL` y `OPENAI_TTS_MODEL`.
- `FAQ_UMBRAL`.
- `PRESUPUESTO_DIARIO_IA`: opcional; por defecto, 2000 llamadas al día.

## 11. Próximos pasos

- Validación jurídica de rutas, plantillas y textos de acogida, y más rutas: trabajo, servicios públicos, salud y cobros abusivos.
- Pruebas con personas reales: tiempo hasta la puerta, sin guardar lo que cuentan.
- Revisión de accesibilidad WCAG 2.2 AA en dispositivos reales.
- "Cómo llegar" a la sede más cercana, y redacción asistida de documentos a partir del relato.

---

Basado en el plan "Web app de rutas de justicia accesible" del equipo y en el repositorio de referencia [`jlrinconj-mcp/compi`](https://github.com/jlrinconj-mcp/compi).
