#!/usr/bin/env sh
# managed-by: agentic-dev-standard. No edites esta copia; cambia el estándar.
# Hook pre-commit de git (agnóstico de herramienta de IA): impide commitear archivos de secretos
# o credenciales de alta confianza. Se instala con `sync.sh --git-hooks` / `sync.ps1 -GitHooks`.
# Exit 0 = permitir, Exit 1 = bloquear. Un humano puede saltarlo a conciencia con `git commit --no-verify`.

set -eu

FAIL=0
report() {
  printf 'BLOQUEADO por git-pre-commit (agentic-dev-standard): %s\n' "$1" >&2
  FAIL=1
}

FILES="$(git diff --cached --name-only --diff-filter=ACMR)"
[ -n "$FILES" ] || exit 0

# 1. Archivos que nunca deben subirse (mismo criterio que templates/.gitignore.base)
OLDIFS="$IFS"
IFS='
'
for f in $FILES; do
  base="${f##*/}"
  case "$base" in
    .env.example|.env.sample|.env.template) ;;
    .env|.env.*|secrets.json|*.pem|*.key|*.pfx)
      report "archivo de secretos en el commit: $f (quítalo con: git restore --staged \"$f\")"
      ;;
  esac
done
IFS="$OLDIFS"

# 2. Credenciales de alta confianza en las líneas añadidas (pocas reglas, casi sin falsos positivos)
ADDED="$(git diff --cached --no-color -U0 --diff-filter=ACMR | grep -E '^\+' | grep -vE '^\+\+\+ ' || true)"
check_pattern() {
  if printf '%s\n' "$ADDED" | grep -qE -e "$2"; then
    report "posible $1 en las líneas añadidas (revisa: git diff --cached)"
  fi
}
if [ -n "$ADDED" ]; then
  check_pattern 'clave privada'                 '-----BEGIN [A-Z ]*PRIVATE KEY-----'
  check_pattern 'access key de AWS'             '(^|[^A-Z0-9])(AKIA|ASIA)[0-9A-Z]{16}([^A-Z0-9]|$)'
  check_pattern 'token de GitHub'               '(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}'
  check_pattern 'API key de Anthropic u OpenAI' 'sk-(ant|proj)-[A-Za-z0-9_-]{20,}'
  check_pattern 'token de Slack'                'xox[baprs]-[A-Za-z0-9-]{10,}'
  check_pattern 'API key de Google'             'AIza[0-9A-Za-z_-]{35}'
fi

if [ "$FAIL" -ne 0 ]; then
  printf 'Si es un falso positivo confirmado por una persona: git commit --no-verify\n' >&2
  exit 1
fi
exit 0
