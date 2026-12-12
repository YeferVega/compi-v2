---
name: parallel-worktrees
description: Aísla agentes escritores en paralelo usando git worktrees y ramas independientes. Úsala cuando una tarea de riesgo Medio o Alto se divida en 2 o más sub-tareas independientes que editen archivos distintos al mismo tiempo. No la uses para trabajo secuencial o de un solo agente.
metadata:
  version: "0.3.0"
  managed-by: agentic-dev-standard
---

<!-- managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar. -->

# Paralelismo aislado con `git worktree`

Cuando varios agentes escriben en paralelo, compartir el mismo directorio provoca colisiones de archivos, índices sucios y pruebas rotas. Cada agente escritor trabaja en su propio **worktree** y su propia **rama**.

## Reglas de oro
1. **Propiedad disjunta de archivos:** define antes de arrancar qué rutas puede editar cada worker. Si dos sub-tareas tocan los mismos archivos, ejecútalas en secuencia, no en paralelo.
2. **Contratos congelados primero:** si los workers comparten interfaces o tipos, `architect` define los contratos y se commitean en la rama base **antes** de crear los worktrees.
3. **Un worktree = una rama = un worker:** usa `.standard/scripts/worktree.sh` (o `worktree.ps1` en PowerShell):
   - Crear: `worktree.sh new <slug> [rama-base]` → crea `../<repo>-wt/<slug>` en rama `agent/<slug>`.
   - Listar: `worktree.sh list`
   - Limpiar tras integrar: `worktree.sh remove <slug>`
4. **Citas literales en el brief:** entrega a cada worker sus criterios de aceptación literales, las rutas exactas que posee y las que **no** debe tocar.
5. **Integración ordenada:**
   - Cada worker termina con su build + tests en verde y un commit atómico en `agent/<slug>`.
   - El orquestador integra una rama a la vez (`git merge --no-ff` o rebase según el proyecto), ejecuta la **suite completa** tras integrar todas, pasa `qa-auditor` si el nivel es Alto y luego elimina los worktrees (`worktree.sh remove <slug>`).
