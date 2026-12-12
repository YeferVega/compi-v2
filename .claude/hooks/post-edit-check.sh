#!/usr/bin/env sh
# managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar.
# Hook PostToolUse (matcher: Edit|Write) para feedback rápido por archivo editado.
# Si hay hallazgos, informa al modelo vía stdout JSON (hookSpecificOutput.additionalContext).

set -eu

PAYLOAD="$(cat)"

have_node() { command -v node >/dev/null 2>&1 && node -e '' >/dev/null 2>&1; }
have_py3()  { command -v python3 >/dev/null 2>&1 && python3 -c '' >/dev/null 2>&1; }
have_py()   { command -v python >/dev/null 2>&1 && python -c '' >/dev/null 2>&1; }
have_jq()   { command -v jq >/dev/null 2>&1 && jq --version >/dev/null 2>&1; }

# Extrae tool_input.file_path con parser JSON real (normaliza backslashes de Windows y evita stubs rotos)
extract_file_path() {
  if have_node; then
    printf '%s' "$PAYLOAD" | node -e '
const fs = require("fs");
try {
  const d = JSON.parse(fs.readFileSync(0, "utf8"));
  const p = (d.tool_input && d.tool_input.file_path) || "";
  process.stdout.write(p.replace(/\\/g, "/"));
} catch {}
' 2>/dev/null
  elif have_py3; then
    printf '%s' "$PAYLOAD" | python3 -c '
import json, sys
try:
    d = json.load(sys.stdin)
    p = (d.get("tool_input") or {}).get("file_path") or ""
    print(p.replace("\\", "/"), end="")
except Exception:
    pass
' 2>/dev/null
  elif have_py; then
    printf '%s' "$PAYLOAD" | python -c '
import json, sys
try:
    d = json.load(sys.stdin)
    p = (d.get("tool_input") or {}).get("file_path") or ""
    print(p.replace("\\", "/"), end="")
except Exception:
    pass
' 2>/dev/null
  elif have_jq; then
    printf '%s' "$PAYLOAD" | jq -r '.tool_input.file_path // empty' 2>/dev/null | sed 's|\\|/|g'
  else
    printf '%s' "$PAYLOAD" | sed -nE 's/.*"file_path"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/p' | head -n 1 | sed 's|\\\\|/|g'
  fi
}

emit_context() {
  msg="$1"
  [ -n "$msg" ] || return 0
  if have_node; then
    node -e '
console.log(JSON.stringify({hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: process.argv[1]}}));
' "$msg"
  elif have_py3; then
    python3 -c '
import json, sys
print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": sys.argv[1]}}))
' "$msg"
  elif have_py; then
    python -c '
import json, sys
print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": sys.argv[1]}}))
' "$msg"
  else
    printf '%s\n' "$msg" >&2
    exit 2
  fi
}

FILE="$(extract_file_path)" || FILE=""
[ -n "$FILE" ] && [ -f "$FILE" ] || exit 0

OUT=""
RC=0
case "$FILE" in
  *.py)
    if command -v ruff >/dev/null 2>&1; then
      OUT="$(ruff check "$FILE" 2>&1)" || RC=$?
    elif command -v uv >/dev/null 2>&1 && uv run --no-sync ruff --version >/dev/null 2>&1; then
      OUT="$(uv run --no-sync ruff check "$FILE" 2>&1)" || RC=$?
    fi
    ;;
  *.ts|*.tsx|*.js|*.jsx)
    if command -v biome >/dev/null 2>&1; then
      OUT="$(biome check "$FILE" 2>&1)" || RC=$?
    elif [ -x "./node_modules/.bin/biome" ]; then
      OUT="$(./node_modules/.bin/biome check "$FILE" 2>&1)" || RC=$?
    fi
    ;;
  *.json)
    # Excluir archivos JSONC conocidos que permiten comentarios o trailing commas
    case "$FILE" in
      *tsconfig*.json|*jsconfig*.json|*/.vscode/*.json|*/.devcontainer/*.json|*.eslintrc.json|*biome.json) ;;
      *)
        if have_node; then
          OUT="$(node -e 'try { JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); } catch (e) { console.error(e.message); process.exit(1); }' "$FILE" 2>&1)" || RC=$?
        elif have_py3; then
          OUT="$(python3 -m json.tool "$FILE" 2>&1 >/dev/null)" || RC=$?
        elif have_py; then
          OUT="$(python -m json.tool "$FILE" 2>&1 >/dev/null)" || RC=$?
        fi
        ;;
    esac
    ;;
  *.cs)
    if [ "${AGENTIC_POST_FORMAT_CS:-0}" = "1" ] && command -v dotnet >/dev/null 2>&1; then
      OUT="$(dotnet format --verify-no-changes --include "$FILE" 2>&1)" || RC=$?
    fi
    ;;
esac

if [ "$RC" -ne 0 ] && [ -n "$OUT" ]; then
  emit_context "post-edit-check ($FILE): $OUT"
fi

exit 0
