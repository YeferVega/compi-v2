---
name: plan-light
description: Planificación ligera para tareas de riesgo Alto (dinero, seguridad, datos persistentes, concurrencia, contratos públicos, borrado) o que tocan varios módulos o duran más de una sesión. Úsala antes de escribir código de producción en esas tareas. No la uses para cambios pequeños o de riesgo bajo.
metadata:
  version: "0.3.0"
  managed-by: agentic-dev-standard
---

<!-- managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar. -->

# Planificación ligera

1. **Inspecciona** el código y las pruebas afectadas, y lee `.specify/constitution.md` y, si existe, `.specify/spec.md`.
2. **Crea** `.specify/features/<slug>.md` con la plantilla de abajo. Breve: si pasa de una página, la tarea es demasiado grande; divídela.
3. **Presenta** un resumen de 5 líneas al usuario y **espera confirmación explícita** (si eres un subagente, devuelve el plan al orquestador para que pida esa confirmación). No escribas código de producción antes.
4. Al implementar, marca los pasos y anota las decisiones en el mismo archivo. Al delegar a subagentes, pásales los criterios de aceptación **literales**.

## Plantilla

```markdown
# <Feature>
Estado: propuesta | aprobada | en curso | terminada · Nivel: Alto · Reglas: <ids del spec>

## Objetivo
<qué problema resuelve, en 2 líneas>

## Archivos impactados
- <ruta>: <crear | modificar> — <por qué>

## Casos borde y fallos
- <límite exacto, ±1 unidad mínima, vacío, duplicado, concurrencia, permisos, fallo de dependencia>

## Rollback / Compatibilidad (si toca datos o contratos públicos)
- <cómo revertir o mantener compatibilidad hacia atrás; "No aplica" si no toca datos/contratos>

## Criterios de aceptación
- DADO … CUANDO … ENTONCES …   (mínimo 3)

## Pasos
- [ ] 1. <paso pequeño y verificable>

## Decisiones
- <fecha> <decisión> — <motivo>
```
