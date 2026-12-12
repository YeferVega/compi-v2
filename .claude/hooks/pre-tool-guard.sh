#!/usr/bin/env sh
# managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar.
# Hook PreToolUse (matcher: Bash|PowerShell) para bloquear comandos destructivos y fuga de secretos.
# Exit 0 = permitir, Exit 2 = bloquear (motivo en stderr).

# Los patrones de grep/sed/awk llevan $(...), backticks y $HOME literales a propósito.
# shellcheck disable=SC2016

set -eu

PAYLOAD="$(cat)"

have_node() { command -v node >/dev/null 2>&1 && node -e '' >/dev/null 2>&1; }
have_py3()  { command -v python3 >/dev/null 2>&1 && python3 -c '' >/dev/null 2>&1; }
have_py()   { command -v python >/dev/null 2>&1 && python -c '' >/dev/null 2>&1; }
have_jq()   { command -v jq >/dev/null 2>&1 && jq --version >/dev/null 2>&1; }

# Extrae exclusivamente tool_input.command del payload JSON (evita falsos positivos y stubs rotos de Windows Store)
extract_command() {
  if have_node; then
    printf '%s' "$PAYLOAD" | node -e '
const fs = require("fs");
try {
  const d = JSON.parse(fs.readFileSync(0, "utf8"));
  process.stdout.write((d.tool_input && d.tool_input.command) || "");
} catch {}
' 2>/dev/null
  elif have_py3; then
    printf '%s' "$PAYLOAD" | python3 -c '
import json, sys
try:
    d = json.load(sys.stdin)
    print((d.get("tool_input") or {}).get("command") or "", end="")
except Exception:
    pass
' 2>/dev/null
  elif have_py; then
    printf '%s' "$PAYLOAD" | python -c '
import json, sys
try:
    d = json.load(sys.stdin)
    print((d.get("tool_input") or {}).get("command") or "", end="")
except Exception:
    pass
' 2>/dev/null
  elif have_jq; then
    printf '%s' "$PAYLOAD" | jq -r '.tool_input.command // empty' 2>/dev/null
  else
    # Fallback POSIX sin deps externas (desescapa \")
    printf '%s' "$PAYLOAD" | sed -nE 's/.*"command"[[:space:]]*:[[:space:]]*"(([^"\\]|\\.)*)".*/\1/p' | head -n 1 | sed 's/\\"/"/g'
  fi
}

block() {
  printf 'BLOQUEADO por pre-tool-guard: %s\n' "$1" >&2
  exit 2
}

CMD="$(extract_command)" || CMD=""
if [ -z "$CMD" ]; then
  if printf '%s' "$PAYLOAD" | grep -q '"command"'; then
    block "no se pudo parsear tool_input.command (fail-closed)."
  fi
  exit 0
fi

# Quita cuerpos de heredoc literal usados como mensaje (git commit -m "$(cat <<'EOF' ... EOF)", gh pr create --body ...).
# Solo si el delimitador va entre comillas simples (sin expansión), cierra la línea y el comando es git/gh:
# cualquier otro heredoc (p. ej. sh <<'EOF') se sigue evaluando completo.
strip_message_heredocs() {
  awk '
    skip {
      t = $0; gsub(/^[[:space:]]+|[[:space:]]+$/, "", t)
      if (t == delim) { skip = 0; closing = 1 }
      next
    }
    closing {
      closing = 0
      sub(/^[[:space:]]*\)/, "")
    }
    {
      if (match($0, /(^|[;&|[:space:]])(git|gh)[[:space:]][^;&|]*[[:space:]](-[a-zA-Z]*m|--message|--body|-b|--notes|-n)[[:space:]]+"\$\(cat[[:space:]]+<<-?\047[A-Za-z_][A-Za-z0-9_]*\047[[:space:]]*$/) &&
          match($0, /(-[a-zA-Z]*m|--message|--body|-b|--notes|-n)[[:space:]]+"\$\(cat[[:space:]]+<<-?\047[A-Za-z_][A-Za-z0-9_]*\047[[:space:]]*$/)) {
        head = substr($0, 1, RSTART - 1)
        frag = substr($0, RSTART, RLENGTH)
        flag = frag; sub(/[[:space:]].*$/, "", flag)
        delim = frag; sub(/^[^\047]*\047/, "", delim); sub(/\047.*$/, "", delim)
        printf "%s%s \"", head, flag
        skip = 1
        next
      }
      print
    }'
}

# Quita mensajes de commit (-m/-am/--message "...") ANTES de normalizar, salvo que contengan sustitución de comandos $(...) o backticks (N1)
FLAT="$(printf '%s\n' "$CMD" | tr -d '\r' | strip_message_heredocs | tr '\n' ' ')"
if printf '%s' "$FLAT" | grep -qE '(-[a-zA-Z]*m|--message)[[:space:]=]*"[^"]*(\$\(|`)'; then
  NO_COMMIT_MSG="$FLAT"
else
  NO_COMMIT_MSG="$(printf '%s' "$FLAT" | sed -E 's/(-[a-zA-Z]*m|--message)[[:space:]=]*("([^"\\]|\\.)*"|'\''[^'\'']*'\'')//g')"
fi
NORM="$(printf '%s' "$NO_COMMIT_MSG" | sed -E 's/["'"'"']//g')"

# 1. Comandos destructivos de Git (incl. git -C <dir>, -uf, --force-with-lease=..., --mirror, --delete, +refspec, :refspec, reset HEAD --hard, y dentro de $(...)/backticks)
if printf '%s' "$NORM" | grep -qE '(^|[;&|[:space:](`])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+push([[:space:]][^;&|)`]*)?[[:space:]](-[a-zA-Z]*f[a-zA-Z]*|--force(-with-lease|-if-includes)?(=[^[:space:]]*)?|--mirror|--delete)([[:space:];&|)`]|$)'; then
  block "git push forzado, mirror o borrado remoto prohibido por el estándar."
fi

if printf '%s' "$NORM" | grep -qE '(^|[;&|[:space:](`])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+push[[:space:]]+[^;&|)`]*[[:space:]][+:][^[:space:];&|)`]+'; then
  block "git push con refspec forzado (+rama) o borrado (:rama) prohibido por el estándar."
fi

if printf '%s' "$NORM" | grep -qE '(^|[;&|[:space:](`])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+reset([[:space:]][^;&|)`]*)?[[:space:]]--hard([[:space:];&|)`]|$)'; then
  block "git reset --hard requiere confirmación manual fuera del agente."
fi

if printf '%s' "$NORM" | grep -qE '(^|[;&|[:space:](`])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+clean([[:space:]][^;&|)`]*)?[[:space:]](-[a-zA-Z]*f[a-zA-Z]*|--force)([[:space:];&|)`]|$)' \
   && ! printf '%s' "$NORM" | grep -qE '[[:space:]]clean([[:space:]][^;&|)`]*)?[[:space:]](-[a-zA-Z]*n[a-zA-Z]*|--dry-run)([[:space:];&|)`]|$)'; then
  block "git clean -f borra archivos sin seguimiento de forma irreversible (usa -n para previsualizar)."
fi

if printf '%s' "$NORM" | grep -qE '(^|[;&|[:space:](`])git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+(commit|push|merge)([[:space:]][^;&|)`]*)?[[:space:]]--no-verify([[:space:];&|)`]|$)'; then
  block "--no-verify omite los hooks de git (incluido el guard de secretos del estándar)."
fi

# 2. Borrado recursivo forzado en rutas críticas, evaluado por segmento con awk (portable BSD/macOS + GNU)
SEGMENTS="$(printf '%s\n' "$NORM" | awk '{ gsub(/&&|\|\||[;|]/, "\n"); print }')"
printf '%s\n' "$SEGMENTS" | while IFS= read -r seg; do
  [ -n "$seg" ] || continue
  # Bash rm (cualquier orden de -r/-f/--recursive/--force)
  if printf '%s' "$seg" | grep -qE '(^|[[:space:]])rm[[:space:]]' \
     && printf '%s' "$seg" | grep -qE '[[:space:]](-[a-zA-Z]*r[a-zA-Z]*|--recursive)([[:space:]]|$)' \
     && printf '%s' "$seg" | grep -qE '[[:space:]](-[a-zA-Z]*f[a-zA-Z]*|--force)([[:space:]]|$)' \
     && printf '%s' "$seg" | grep -qE '[[:space:]](/|/\*|~|~/|\$HOME/?|\.git/?|\.\.?/?|\*)([[:space:]]|$)'; then
    block "borrado recursivo forzado en ruta crítica."
  fi
  # PowerShell Remove-Item (cualquier orden de -Recurse/-Force dentro del mismo segmento)
  if printf '%s' "$seg" | grep -iqE '(^|[[:space:]])(remove-item|ri|del|rm)[[:space:]]' \
     && printf '%s' "$seg" | grep -iqE '[[:space:]]-(r|recurse)([[:space:]]|$)' \
     && printf '%s' "$seg" | grep -iqE '[[:space:]]-(fo|force)([[:space:]]|$)' \
     && printf '%s' "$seg" | grep -iqE '[[:space:]](/|/\*|~|~/|\$HOME/?|\.git/?|[A-Za-z]:\\?)([[:space:]]|$)'; then
    block "borrado recursivo forzado en ruta crítica (PowerShell)."
  fi
done || exit $?

# 3. Lectura o volcado de archivos de secretos vía shell
# Elimina solo segmentos de redirección a .gitignore (evita bypass tipo "cat .env; echo x >> .gitignore") y plantillas seguras
CLEAN_SEC="$(printf '%s' "$NO_COMMIT_MSG" \
  | sed -E 's/[^;&|]*>>?[[:space:]]*\.gitignore//g' \
  | sed -E 's/\.env\.(example|sample|template)//g')"

if printf '%s' "$CLEAN_SEC" | grep -qE '(^|[[:space:]/\\"'"'"';|&<>(`])(\.env(\.[a-zA-Z0-9_*?-]+|\*)?|secrets\.json|[^[:space:]"'"'"';|&<>()`]+\.(pem|key|pfx))([[:space:]"'"'"'\\;|&<>*`) ]|$)'; then
  block "acceso a archivos de secretos (.env, secrets.json, .pem, .key, .pfx) vía shell prohibido."
fi

exit 0
