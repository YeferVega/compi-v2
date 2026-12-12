---
name: tdd-execution
description: Ciclo rojo-verde-verificar-limpiar para implementar lógica de negocio, endpoints, integraciones o corregir bugs (test de regresión). Úsala en tareas de riesgo Medio o Alto, después de tener criterios de aceptación.
metadata:
  version: "0.3.0"
  managed-by: agentic-dev-standard
---

<!-- managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar. -->

# Ejecución guiada por pruebas

Las reglas del perfil de stack (comandos, ubicación y convenciones de pruebas) y de `.specify/constitution.md` del proyecto mandan sobre este ciclo genérico.

1. **Rojo.** Escribe primero las pruebas, desde los criterios de aceptación (o reproducción del bug) y no desde la implementación:
   - Cada criterio de aceptación → al menos una prueba. En bugfixes: una prueba de regresión que reproduzca el fallo exacto.
   - Casos borde obligatorios: límite exacto, una unidad mínima por debajo y por encima, entrada vacía o nula, duplicado. Si hay estado compartido: concurrencia. Si hay dependencias externas: su fallo.
   - Para cálculos con invariantes (sumas, saldos, repartos): una prueba de propiedad con semilla fija.
   - **Anti-mocks frágiles:** prefiere fakes deterministas (reloj falso, repositorios in-memory) o pruebas de integración reales antes que mocks acoplados a llamadas internas.
   - Ejecuta y confirma que fallan **por la razón esperada** (falta de implementación o bug reproducido, no un error en la prueba).
2. **Verde.** Implementación mínima para pasar las pruebas. Sin funcionalidad especulativa.
3. **Verificar.** Build completo, linters/formato y suite completa, no solo las pruebas nuevas. Si algo falla, corrige y repite (máximo 3 vueltas; luego detente y explica).
4. **Limpiar.** Sin logs temporales, código muerto, pruebas omitidas ni `TODO` sin dueño. Refactoriza solo lo que tocaste, con las pruebas en verde.
5. **Reportar.** Pruebas añadidas y qué regla cubre cada una, resultado exacto de build y pruebas, y lo que no se verificó.

Nunca debilites una prueba para que pase. Si el criterio es ambiguo, pregunta.
