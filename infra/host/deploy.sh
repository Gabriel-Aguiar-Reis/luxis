#!/bin/bash
# Põe uma versão no ar: /opt/luxis/deploy.sh <git-sha>   (saída 0 = no ar na versão pedida)
# No boot, luxis-app.service chama: deploy.sh --boot      (sobe a versão atual, sem baixar nada)
#
# Falha antes de trocar os contêineres: nada muda no que está no ar. Falha depois: volta à current-tag.
# Migração não é revertida: ela precisa funcionar também com a versão anterior do backend.
#
# A saída padrão só tem os passos, porque o workflow a imprime num log que pode ser público. O detalhe
# (que cita o ID da conta e pode citar dados do banco) fica em /run/luxis/deploy.log, só para o root.
set -euo pipefail

DIR="${LUXIS_DIR:-/opt/luxis}"
RUN="${LUXIS_RUN:-/run/luxis}"
ESPERA="${LUXIS_ESPERA:-180}"
DETALHE="$RUN/deploy.log"

log() { printf '%s %s\n' "$(date -u +%H:%M:%S)" "$*"; }
conf() { jq -er "$1" "$DIR/env.json"; }
ler() { if [ -f "$DIR/$1" ]; then cat "$DIR/$1"; fi; }
gravar() {
  printf '%s\n' "$2" > "$DIR/$1.tmp"
  mv -f "$DIR/$1.tmp" "$DIR/$1"
}

# passo <descrição> <comando...>: comando com a saída no arquivo de detalhe.
passo() {
  log "$1"
  shift
  "$@" >> "$DETALHE" 2>&1 < /dev/null
}

# pilha <tag> <argumentos do docker compose...>
pilha() {
  local tag="$1" arquivo="$RUN/compose-$1.env"
  shift
  cat > "$arquivo" <<ENV
AWS_REGION=$AWS_DEFAULT_REGION
LUXIS_DOMAIN=$DOMINIO
LUXIS_BACKEND_IMAGE=$REGISTRO/luxis-backend:$tag
LUXIS_ADMIN_IMAGE=$REGISTRO/luxis-admin:$tag
LUXIS_SITE_IMAGE=$REGISTRO/luxis-site:$tag
CADDYFILE_SHA=$(sha256sum "$DIR/Caddyfile" | cut -d' ' -f1)
ENV
  docker compose --env-file "$arquivo" "$@"
}

entrar_no_ecr() { aws ecr get-login-password | docker login --username AWS --password-stdin "$REGISTRO"; }

baixar() {
  pilha "$1" pull --quiet backend admin site &&
    pilha "$1" pull --quiet --policy missing caddy
}

subir() { pilha "$1" up -d --remove-orphans --pull never; }

responde() { curl -fsS -o /dev/null --max-time 5 "$@"; }

# Endereços fixos do compose.yml. No Caddy basta ele responder na porta 80 (em produção, o redirecionamento
# para HTTPS): o primeiro certificado pode levar mais que o prazo daqui.
saudavel() {
  responde http://172.28.0.10:3000/health &&
    responde http://172.28.0.11:3000/ &&
    responde http://172.28.0.12:3000/ &&
    responde -H "Host: api.$DOMINIO" http://127.0.0.1/health
}

esperar() {
  local fim=$((SECONDS + ESPERA))
  until saudavel; do
    [ "$SECONDS" -lt "$fim" ] || return 1
    sleep 3
  done
}

# limpar <tags a manter...>: apaga as outras imagens luxis-* deste registro.
limpar() {
  local ref
  docker image ls --format '{{.Repository}}:{{.Tag}}' | while read -r ref; do
    case "$ref" in
      "$REGISTRO"/luxis-backend:* | "$REGISTRO"/luxis-admin:* | "$REGISTRO"/luxis-site:*)
        case " $* " in
          *" ${ref##*:} "*) ;;
          *) docker image rm "$ref" || true ;;
        esac
        ;;
    esac
  done
}

deploy() {
  local novo="$1" atual anterior
  atual="$(ler current-tag)"
  anterior="$(ler previous-tag)"

  # Antes de trocar os contêineres.
  abortar() {
    log "ERRO: $1. Nada foi trocado; no ar: ${atual:-nenhuma versão}. Detalhe na instância: $DETALHE"
    passo "Apagando as imagens que não entraram" limpar "$atual" "$anterior" || true
    exit 1
  }

  [ -s "$DIR/rds-ca.pem" ] || abortar "falta $DIR/rds-ca.pem (rode $DIR/setup.sh)"
  if ! passo "Lendo os segredos" "$DIR/render-env.sh"; then
    grep '^Parâmetro ausente' "$DETALHE" || true
    abortar "não deu para montar as variáveis"
  fi
  passo "Entrando no ECR" entrar_no_ecr || abortar "login no ECR"
  passo "Baixando as imagens de $novo" baixar "$novo" || abortar "imagem não encontrada ou download interrompido"
  # A volta não recupera um Caddyfile quebrado (os arquivos da máquina não são versionados aqui).
  passo "Conferindo o Caddyfile" pilha "$novo" run --rm --no-deps -T caddy \
    caddy validate --config /etc/caddy/Caddyfile || abortar "Caddyfile inválido"
  passo "Rodando a migração" pilha "$novo" run --rm --no-deps -T migracao npm run prod:migration:run ||
    abortar "migração falhou (log em /luxis/migrations)"

  if passo "Trocando os contêineres" subir "$novo" &&
    passo "Esperando backend, painel, site e Caddy (até $ESPERA s)" esperar; then
    if [ "$novo" != "$atual" ]; then
      anterior="$atual"
      if [ -n "$anterior" ]; then gravar previous-tag "$anterior"; fi
    fi
    gravar current-tag "$novo"
    # Permite usar "docker compose ps" etc. à mão em /opt/luxis.
    cp "$RUN/compose-$novo.env" "$DIR/.env"
    passo "Apagando imagens antigas" limpar "$novo" "$anterior" || true
    log "No ar: $novo"
    return 0
  fi

  log "ERRO: $novo não respondeu. Logs em /luxis/{backend,admin,site,caddy}; detalhe na instância: $DETALHE"
  pilha "$novo" ps -a >> "$DETALHE" 2>&1 || true
  if [ -z "$atual" ]; then
    log "Primeiro deploy: não há versão anterior para voltar. Os contêineres ficaram de pé para diagnóstico."
    exit 1
  fi
  if [ "$atual" = "$novo" ]; then
    log "$novo já era a versão atual: não há para onde voltar. Para a anterior: deploy.sh ${anterior:-<sha>}"
    exit 1
  fi
  if passo "Voltando a $atual" subir "$atual" && passo "Esperando a versão anterior" esperar; then
    log "De volta a $atual. A migração de $novo, se houve, continua aplicada."
  else
    log "ERRO: a versão anterior ($atual) também não respondeu. O sistema pode estar fora do ar."
  fi
  passo "Apagando as imagens que não entraram" limpar "$atual" "$anterior" || true
  exit 1
}

boot() {
  local atual
  atual="$(ler current-tag)"
  if [ -z "$atual" ]; then
    log "Nenhum deploy feito ainda."
    return 0
  fi
  passo "Lendo os segredos" "$DIR/render-env.sh"
  passo "Subindo $atual" subir "$atual"
  passo "Esperando a pilha responder" esperar
  log "No ar: $atual"
}

principal() {
  if [ $# -ne 1 ] || { [ "$1" != --boot ] && [[ ! "$1" =~ ^[0-9a-f]{7,40}$ ]]; }; then
    echo "uso: $0 <git-sha>" >&2
    exit 2
  fi

  mkdir -p "$RUN"
  chmod 0700 "$RUN"
  # Um de cada vez. O boot espera um deploy em curso; um deploy não espera.
  exec 9> "$RUN.lock"
  if [ "$1" = --boot ]; then
    flock -w 900 9
  elif ! flock -n 9; then
    log "ERRO: já há um deploy em andamento."
    exit 1
  fi

  AWS_DEFAULT_REGION="$(conf .aws_region)"
  export AWS_DEFAULT_REGION
  # Token do ECR em memória, não em /root/.docker.
  export DOCKER_CONFIG="$RUN/docker"
  export COMPOSE_PROGRESS=plain

  if [ "$1" != --boot ] && [ -z "${LUXIS_SINCRONIZADO:-}" ]; then
    : > "$DETALHE"
    if ! passo "Sincronizando os arquivos da máquina" \
      aws s3 sync "s3://$(conf .config_bucket)/host/" "$DIR/" --no-progress; then
      log "ERRO: não deu para sincronizar. Nada foi trocado. Detalhe na instância: $DETALHE"
      exit 1
    fi
    # O S3 não guarda o bit de execução.
    chmod 0755 "$DIR"/*.sh
    # Continua no deploy.sh que acabou de chegar.
    LUXIS_SINCRONIZADO=1 exec "$DIR/deploy.sh" "$1"
  fi

  DOMINIO="$(conf .domain_name)"
  REGISTRO="$(conf .ecr_registry)"
  # O Compose lê o compose.yml (e um compose.override.yml, se houver) daqui.
  cd "$DIR"

  if [ "$1" = --boot ]; then boot; else deploy "$1"; fi
}

principal "$@"
