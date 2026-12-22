#!/usr/bin/env bash
# Testa infra/host/deploy.sh e render-env.sh com aws, docker e curl falsos no PATH.
# Nada é chamado de verdade; as chamadas ficam registradas em um arquivo e são conferidas aqui.
# shellcheck disable=SC2016,SC2329  # comandos falsos entre aspas simples; funções chamadas por conferir()
set -uo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
base="$(mktemp -d)"
trap 'rm -rf "$base"' EXIT
falhas=0

ANTIGO=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
NOVO=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
VELHO=cccccccccccccccccccccccccccccccccccccccc
REGISTRO=000000000000.dkr.ecr.us-east-2.amazonaws.com

# ------------------------------------------------------------ comandos falsos
falsos="$base/bin"
mkdir -p "$falsos"

cat > "$falsos/aws" <<'FALSO'
#!/usr/bin/env bash
echo "aws $*" >> "$CHAMADAS"
case "$1 $2" in
  "s3 sync")
    [ -z "${FALHA_SYNC:-}" ] || exit 1
    # O S3 não guarda o bit de execução.
    chmod 0644 "$LUXIS_DIR"/*.sh
    ;;
  "ssm get-parameters")
    shift 2
    nomes=()
    while [ $# -gt 0 ]; do
      case "$1" in
        --names) shift; while [ $# -gt 0 ] && [ "${1#--}" = "$1" ]; do nomes+=("$1"); shift; done ;;
        *) shift ;;
      esac
    done
    [ "${#nomes[@]}" -le 10 ] || { echo "mais de 10 nomes" >&2; exit 255; }
    # Como a AWS: parâmetro ausente vai para InvalidParameters e a saída continua 0.
    printf '%s\n' "${nomes[@]}" | jq -R . | jq -s --arg ausente "${PARAMETRO_AUSENTE:-}" '{
      Parameters: [.[] | select(. != $ausente) | {Name: ., Value: ("$val#\u0027or\"" + .)}],
      InvalidParameters: [.[] | select(. == $ausente)]
    }'
    ;;
  "ecr get-login-password") echo senha-falsa ;;
  *) echo "aws inesperado: $*" >&2; exit 99 ;;
esac
FALSO

cat > "$falsos/docker" <<'FALSO'
#!/usr/bin/env bash
linha="docker $*"
if [ "$1" = compose ]; then
  arquivo="$(printf '%s\n' "$@" | grep -A1 -x -- --env-file | tail -1)"
  tag="$(sed -n 's/^LUXIS_BACKEND_IMAGE=.*://p' "$arquivo")"
  # Registro sem o --env-file, com a tag no fim: "docker compose up -d ... tag=<tag>"
  linha="$(echo "$linha" | sed "s|--env-file [^ ]* ||") tag=$tag"
fi
echo "$linha" >> "$CHAMADAS"
case "$linha" in
  "docker login "*) cat >/dev/null ;;
  "docker compose pull "*) [ -z "${FALHA_PULL:-}" ] || exit 1 ;;
  "docker compose run "*" caddy "*) [ -z "${FALHA_CADDYFILE:-}" ] || exit 1 ;;
  "docker compose run "*" migracao "*)
    echo "SEGREDO-NA-SAIDA-DA-MIGRACAO"
    [ -z "${FALHA_MIGRACAO:-}" ] || exit 1 ;;
  "docker compose up "*) echo "$tag" > "$NO_AR" ;;
  "docker image ls "*) cat "$IMAGENS" ;;
esac
exit 0
FALSO

cat > "$falsos/curl" <<'FALSO'
#!/usr/bin/env bash
echo "curl $*" >> "$CHAMADAS"
[ "$(cat "$NO_AR")" != "${TAG_DOENTE:-}" ] || exit 22
FALSO

printf '#!/usr/bin/env bash\necho "flock $*" >> "$CHAMADAS"\n[ -z "${OCUPADO:-}" ]\n' > "$falsos/flock"
printf '#!/usr/bin/env bash\nexit 0\n' > "$falsos/sleep"
chmod +x "$falsos"/*

# ------------------------------------------------------------ apoio
# preparar <cenário> <current-tag ou ""> <previous-tag ou "">
preparar() {
  cenario="$1"
  export LUXIS_DIR="$base/$cenario/opt" LUXIS_RUN="$base/$cenario/run" LUXIS_ESPERA=1
  export CHAMADAS="$base/$cenario/chamadas" NO_AR="$base/$cenario/no-ar" IMAGENS="$base/$cenario/imagens"
  mkdir -p "$LUXIS_DIR"
  cp "$raiz"/host/* "$LUXIS_DIR/" 2>/dev/null
  chmod 0755 "$LUXIS_DIR"/*.sh 2>/dev/null
  echo "certificado falso" > "$LUXIS_DIR/rds-ca.pem"
  : > "$CHAMADAS"
  echo "$2" > "$NO_AR"
  if [ -n "$2" ]; then echo "$2" > "$LUXIS_DIR/current-tag"; fi
  if [ -n "$3" ]; then echo "$3" > "$LUXIS_DIR/previous-tag"; fi
  for t in "$NOVO" "$ANTIGO" "$VELHO"; do
    for r in backend admin site; do echo "$REGISTRO/luxis-$r:$t"; done
  done > "$IMAGENS"
  printf 'caddy:2\nredis:%s\n%s/outro:%s\n' "$VELHO" "$REGISTRO" "$VELHO" >> "$IMAGENS"
  # 12 parâmetros: obriga a dividir em mais de uma chamada (o SSM aceita 10 nomes).
  jq -n --arg r "$REGISTRO" '{
    domain_name: "exemplo.test", aws_region: "us-east-2", config_bucket: "balde", ecr_registry: $r,
    environment: {NODE_ENV: "production", DB_HOST: "db.exemplo.test"},
    secret_parameters: ({DB_PASSWORD: "/luxis/prod/db-password", SITE_PROXY_SECRET: "/luxis/prod/site-proxy-secret"}
      + ([range(10) | {key: "EXTRA_\(.)", value: "/luxis/prod/extra-\(.)"}] | from_entries))
  }' > "$LUXIS_DIR/env.json"
}

rodar() {
  saida="$(env PATH="$falsos:$PATH" "$@" 2>&1)"
  rc=$?
}

conferir() {
  local nome="$1"
  shift
  if "$@"; then
    echo "ok   - $cenario: $nome"
  else
    echo "FAIL - $cenario: $nome"
    falhas=$((falhas + 1))
    printf '%s\n' "$saida" | sed 's/^/       | /'
  fi
}

passou() { [ "$rc" -eq 0 ]; }
falhou() { [ "$rc" -ne 0 ] && [ "$rc" -lt 126 ]; }
chamou() { grep -q -- "$1" "$CHAMADAS"; }
nao_chamou() { ! grep -q -- "$1" "$CHAMADAS"; }
vezes() { [ "$(grep -c -- "$2" "$CHAMADAS")" -eq "$1" ]; }
disse() { grep -q -- "$1" <<< "$saida"; }
nao_disse() { ! disse "$1"; }
tag() { [ "$(cat "$LUXIS_DIR/$1" 2>/dev/null)" = "$2" ]; }
sem_arquivo() { [ ! -e "$1" ]; }
antes() { # <padrão A> antes de <padrão B>
  local a b
  a="$(grep -n -m1 -- "$1" "$CHAMADAS" | cut -d: -f1)"
  b="$(grep -n -m1 -- "$2" "$CHAMADAS" | cut -d: -f1)"
  [ -n "$a" ] && [ -n "$b" ] && [ "$a" -lt "$b" ]
}
modo() { # stat difere entre macOS e Linux
  [ "$(stat -c %a "$1" 2>/dev/null || stat -f %Lp "$1")" = "$2" ]
}

# ------------------------------------------------------------ cenários
preparar sucesso "$ANTIGO" "$VELHO"
rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída 0" passou
conferir "current-tag = novo" tag current-tag "$NOVO"
conferir "previous-tag = antigo" tag previous-tag "$ANTIGO"
conferir "sincroniza antes de ler os segredos" antes "aws s3 sync s3://balde/host/" "aws ssm"
conferir "lê os segredos antes de baixar" antes "aws ssm" "compose pull"
conferir "login antes de baixar" antes "docker login" "compose pull"
conferir "baixa antes de migrar" antes "compose pull" "migracao"
conferir "migra com a imagem nova" chamou "compose run .*migracao.* tag=$NOVO"
conferir "migra antes de subir" antes "migracao" "compose up"
conferir "sobe uma vez, com a tag nova" vezes 1 "compose up .*tag=$NOVO"
conferir "nenhum outro up" vezes 1 "compose up"
conferir "refaz o bit de execução" test -x "$LUXIS_DIR/imds-block.sh"
conferir "divide os nomes em chamadas de até 10" vezes 2 "aws ssm get-parameters"
conferir "saída sem o registro (ID da conta)" nao_disse "$REGISTRO"
conferir "saída sem o texto da migração" nao_disse "SEGREDO-NA-SAIDA"
for s in backend admin site; do
  conferir "$s.env com modo 0600" modo "$LUXIS_RUN/$s.env" 600
done
conferir "segredo com caracteres especiais fica literal" \
  grep -qxF "DB_PASSWORD=\$val#'or\"/luxis/prod/db-password" "$LUXIS_RUN/backend.env"
conferir "backend valida o certificado do banco" grep -q '^DB_SSL_CA_PATH=/' "$LUXIS_RUN/backend.env"
conferir "site recebe o segredo do proxy" grep -q '^SITE_PROXY_SECRET=.' "$LUXIS_RUN/site.env"
conferir "site não recebe a senha do banco" bash -c '! grep -q DB_ "$LUXIS_RUN/site.env"'
conferir "painel não recebe segredo" bash -c '! grep -q luxis/prod "$LUXIS_RUN/admin.env"'

preparar parametro_ausente "$ANTIGO" "$VELHO"
PARAMETRO_AUSENTE=/luxis/prod/db-password rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não baixa" nao_chamou "compose pull"
conferir "não sobe" nao_chamou "compose up"
conferir "diz qual parâmetro falta" disse "/luxis/prod/db-password"
conferir "não grava segredos pela metade" sem_arquivo "$LUXIS_RUN/backend.env"
conferir "current-tag = antigo" tag current-tag "$ANTIGO"

preparar sync_falha "$ANTIGO" ""
FALHA_SYNC=1 rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não chega ao docker" nao_chamou "^docker"

preparar pull_falha "$ANTIGO" ""
FALHA_PULL=1 rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não migra" nao_chamou "migracao"
conferir "não sobe" nao_chamou "compose up"

preparar caddyfile_invalido "$ANTIGO" ""
FALHA_CADDYFILE=1 rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não migra" nao_chamou "migracao"
conferir "não sobe" nao_chamou "compose up"

preparar migracao_falha "$ANTIGO" "$VELHO"
FALHA_MIGRACAO=1 rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não sobe" nao_chamou "compose up"
conferir "current-tag = antigo" tag current-tag "$ANTIGO"
conferir "previous-tag intacta" tag previous-tag "$VELHO"
conferir "apaga a imagem que não entrou" chamou "image rm $REGISTRO/luxis-backend:$NOVO"
conferir "mantém a imagem no ar" nao_chamou "image rm .*:$ANTIGO"

preparar health_falha "$ANTIGO" "$VELHO"
TAG_DOENTE="$NOVO" rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "dois up" vezes 2 "compose up"
conferir "o segundo com a tag antiga" bash -c 'grep "compose up" "$CHAMADAS" | sed -n 2p | grep -q "tag='"$ANTIGO"'"'
conferir "current-tag = antigo" tag current-tag "$ANTIGO"
conferir "previous-tag intacta" tag previous-tag "$VELHO"
conferir "não apaga a versão no ar" nao_chamou "image rm .*:$ANTIGO"

preparar primeiro_deploy_health_falha "" ""
TAG_DOENTE="$NOVO" rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "um só up (sem volta)" vezes 1 "compose up"
conferir "explica que não há versão anterior" disse "não há versão anterior"
conferir "sem current-tag" sem_arquivo "$LUXIS_DIR/current-tag"

preparar limpeza "$ANTIGO" "$VELHO"
rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída 0" passou
conferir "remove só as três imagens velhas" vezes 3 "docker image rm"
for r in backend admin site; do
  conferir "remove luxis-$r velha" chamou "docker image rm $REGISTRO/luxis-$r:$VELHO"
done

preparar mesma_tag "$NOVO" "$ANTIGO"
rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída 0" passou
conferir "previous-tag continua a antiga" tag previous-tag "$ANTIGO"
conferir "não apaga a anterior" nao_chamou "image rm .*:$ANTIGO"

preparar tag_invalida "$ANTIGO" ""
rodar "$LUXIS_DIR/deploy.sh" 'main; reboot'
conferir "saída diferente de 0" falhou
conferir "não chama nada" test ! -s "$CHAMADAS"

preparar deploy_em_andamento "$ANTIGO" ""
OCUPADO=1 rodar "$LUXIS_DIR/deploy.sh" "$NOVO"
conferir "saída diferente de 0" falhou
conferir "não chama aws nem docker" nao_chamou "^aws\|^docker"

preparar boot "$ANTIGO" ""
rodar "$LUXIS_DIR/deploy.sh" --boot
conferir "saída 0" passou
conferir "sobe a versão atual" chamou "compose up .*tag=$ANTIGO"
conferir "não sincroniza, não baixa e não migra" nao_chamou "s3 sync\|compose pull\|migracao"
conferir "current-tag = antigo" tag current-tag "$ANTIGO"

echo
[ "$falhas" -eq 0 ] && echo "tudo certo" || echo "$falhas falha(s)"
exit $((falhas > 0 ? 1 : 0))
