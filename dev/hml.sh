#!/usr/bin/env bash
# `npm run hml`: o Luxis com a marca da Preciosas Semijoias, contra o MESMO backend e banco de
# desenvolvimento (`npm run hml:down` ou Ctrl+C encerra). O painel sobe em :3101 e a loja em :3102, de uma cópia rebrandada em
# ~/.cache/psj-preview; este checkout não é alterado.
#
# As ferramentas de rebrand vivem no repositório do PSJ (remoto `semijoias`, pasta psj/). Para
# usar uma cópia local delas (ex.: antes de mergear uma PR): PSJ_DIR=/caminho/do/psj npm run hml
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# `npm run hml:down`: para o painel e a loja do hml (não mexe no ambiente de dev do Docker).
if [ "${1:-}" = "down" ]; then
  pkill -f 'psj-preview(-tools)?/' 2>/dev/null || true
  for port in 3101 3102 3201 3202; do
    for pid in $(lsof -ti "tcp:$port" -sTCP:LISTEN 2>/dev/null); do
      lsof -p "$pid" -a -d cwd -Fn 2>/dev/null | grep -q 'psj-preview' && kill "$pid" 2>/dev/null || true
    done
  done
  echo "hml: painel e loja encerrados"
  exit 0
fi

TOOLS="${PSJ_DIR:-}"
if [ -z "$TOOLS" ]; then
  git remote get-url semijoias >/dev/null 2>&1 || {
    echo "hml: remoto 'semijoias' não configurado. Rode: git remote add semijoias https://github.com/Preciosas-Semijoias/luxis.git" >&2; exit 1; }
  git fetch -q semijoias main
  git cat-file -e semijoias/main:psj/preview.sh 2>/dev/null || {
    echo "hml: semijoias/main ainda não tem psj/preview.sh (PR não mergeada). Use PSJ_DIR=/caminho/do/psj npm run hml." >&2; exit 1; }
  TOOLS="${XDG_CACHE_HOME:-$HOME/.cache}/psj-preview-tools"
  rm -rf "$TOOLS" && mkdir -p "$TOOLS"
  git archive semijoias/main psj | tar -x -C "$TOOLS"
  TOOLS="$TOOLS/psj"
fi
[ -f "$TOOLS/preview.sh" ] || { echo "hml: $TOOLS/preview.sh não existe." >&2; exit 1; }

# Backend de desenvolvimento no ar? Se não, sobe o ambiente padrão (precisa do Docker).
if ! curl -sf -o /dev/null http://localhost:3000/health; then
  echo "hml: backend de desenvolvimento fora do ar; rodando npm run dev:up"
  npm run dev:up
fi
exec bash "$TOOLS/preview.sh" "$@"
