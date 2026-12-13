# Lugares cercanos, aviso del micrófono, botones adaptables y "¿Por qué este camino?"
Estado: terminada (falta prueba manual en teléfono) · Nivel: Alto (ubicación de la persona) · Reglas: R1, R6, R12 · Tareas: T6.4, T6.15, T6.16, T6.17

## Objetivo
Compi dice a qué puerta ir, pero no dónde queda. Se agrega la sede más cercana (con ubicación o eligiendo departamento y municipio), un aviso del micrófono que no se pierda en la pantalla, botones que se acomodan del celular al monitor y una explicación sencilla de por qué ese camino.

## Archivos impactados
- `src/domain/sitios.ts` (crear): cercanía, listas de lugares y enlaces a mapas. Puro.
- `src/components/cartilla/SitiosCercanos.tsx` (crear): "¿Dónde queda?" en tarjeta, remisión y urgencia.
- `scripts/actualizar-sitios.mts` y `public/datos/sitios.json` (crear): directorio público de datos.gov.co (comisarías y Casas de Justicia).
- `public/sw.js` (modificar): el directorio se guarda para verlo sin señal (red primero).
- `src/components/BotonGrabar.tsx`, `useGrabacion.ts`, `contenido-fijo.ts` (modificar): aviso modal y micrófono bloqueado.
- `Marco.tsx`, `GuardarRuta.tsx`, `Redactor.tsx` (modificar): grillas que se acomodan al ancho.
- `src/data/rutas.json`, `rutas.ts`, `respuesta-publica.ts`, `PorQueCamino.tsx` (crear/modificar): campo `explicacion`.

## Casos borde y fallos
- La persona niega la ubicación o el teléfono no responde en 10 s → listas de departamento y municipio.
- Lejos de toda sede con coordenadas (más de 40 km) → no se adivina el municipio; se ofrece elegirlo.
- Casas de Justicia sin coordenadas → ubicación aproximada solo para ordenar; nunca se muestra distancia.
- Entidades sin datos propios (Fiscalía, SIC, inspección, consultorio, personería, ICBF) → búsqueda en Google Maps por municipio.
- Falla la descarga del directorio → mensaje y se puede reintentar.
- Sin señal y sin copia guardada → el service worker no sirve la página principal en lugar del directorio.
- Micrófono bloqueado (`NotAllowedError`, `SecurityError`) → pasos para permitirlo; otros fallos → mensaje corto de siempre.

## Rollback / Compatibilidad
- No toca la base de datos ni los endpoints. `explicacion` es un campo nuevo con valor por defecto `[]`: una respuesta sin él sigue siendo válida para el esquema de la ruta; el cliente lo exige porque sale del mismo despliegue.
- Revertir: `git revert` de los commits de esta funcionalidad; el service worker cambia su lista, no su versión de caché.

## Criterios de aceptación
- DADO la tarjeta CUANDO la persona no toca "Usar mi ubicación" ENTONCES no se pide la ubicación ni se descarga nada.
- DADO la ubicación permitida CUANDO hay sedes a menos de 40 km ENTONCES se listan de la más cercana a la más lejana, con distancia, teléfono, "Cómo llegar" y "Waze".
- DADO la ubicación negada CUANDO se elige el departamento ENTONCES la lista de municipios muestra solo los de ese departamento.
- DADO cualquier búsqueda ENTONCES solo se pide `/datos/sitios.json`, las coordenadas de la persona no salen del teléfono y nada se guarda en el almacenamiento.
- DADO la salida rápida ENTONCES se borran la ubicación y el municipio elegido.
- DADO "Hablar" sin consentimiento ENTONCES el aviso sale como ventana modal con el foco en el título, dice que toque "Permitir" y se cierra con Esc.
- DADO cada ruta ENTONCES hay "¿Por qué este camino?" con 3 a 5 frases fijas que cumplen la legibilidad.

## Pasos
- [x] 1. `explicacion` en el esquema, los textos de las 8 rutas y "¿Por qué este camino?" en las tres pantallas.
- [x] 2. Aviso del micrófono modal y aviso de micrófono bloqueado.
- [x] 3. Dominio de sitios, script de datos, componente y su lugar en las tres pantallas; service worker.
- [x] 4. Grillas adaptables (GuardarRuta, Redactor, columna en monitores grandes).
- [x] 5. `qa-auditor` y `security-reviewer`: APROBADO CON OBSERVACIONES, sin hallazgos altos. Corregidos: reloj propio de 10 s si el teléfono no responde (medio), `maximumAge: 0`, validación mínima del archivo de sedes, foco atrapado en el aviso del micrófono, claves de lista únicas y pruebas de Waze, horario y municipio sin sedes.
- [ ] 6. Prueba manual en teléfono (ubicación real) y a 320, 375, 768, 1280 y 1920 px.

## Decisiones
- 2026-12-13 Datos abiertos (datos.gov.co), no Google Places — Places es de pago, exige tarjeta y enviaría la ubicación de la persona (decisión del usuario).
- 2026-12-13 "¿Por qué este camino?" con texto fijo por ruta, no generado por la IA — R1; queda en revisión jurídica (decisión del usuario).
- 2026-12-13 Sin builders en paralelo — la máquina estaba con poca memoria (el sistema detuvo el servidor local); se hizo en secuencia por un solo agente.
- 2026-12-13 La prueba CA57 de micrófono denegado pasó de `toBe` exacto a "contiene la frase + 3 pasos + una sola alerta"; se agregó otra que conserva el `toBe` exacto para fallos que no son bloqueo.
- 2026-12-13 Fuera de lo pedido por la auditoría quedan sin cambiar: el aviso se alinea abajo en el celular (más fácil de alcanzar con el pulgar) y centrado desde tablet; la grilla y los tamaños de botón no tienen prueba visual automática.
