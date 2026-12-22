#!/bin/bash
# Prepara a instância. Roda como root no primeiro boot (user_data) e de novo, à mão, quando mudar algo que
# o deploy.sh não aplica: unidades do systemd, bloqueio dos metadados ou configuração do agente.
set -euo pipefail

DIR=/opt/luxis
regiao="$(jq -er .aws_region "$DIR/env.json")"

# ------------------------------------------------------------ CA do RDS (o backend valida o certificado)
novo="$(mktemp)"
trap 'rm -f "$novo"' EXIT
curl -fsSL --retry 5 --retry-all-errors --max-time 60 -o "$novo" \
  "https://truststore.pki.rds.amazonaws.com/$regiao/$regiao-bundle.pem"
grep -q 'BEGIN CERTIFICATE' "$novo"
install -m 0644 "$novo" "$DIR/rds-ca.pem"

# ------------------------------------------------------------ bloqueio dos metadados, depois o Docker
install -m 0644 "$DIR/luxis-imds.service" "$DIR/luxis-app.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable luxis-imds.service luxis-app.service
# Direto, além da unidade: numa segunda execução ela já está ativa e o "start" não faria nada.
"$DIR/imds-block.sh"
systemctl start luxis-imds.service
systemctl enable --now docker.service

# ------------------------------------------------------------ memória e disco no CloudWatch
# O próprio amazon-cloudwatch-agent-ctl habilita e reinicia o serviço.
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s -c "file:$DIR/cloudwatch-agent.json"

echo "Instância pronta. Falta o deploy: $DIR/deploy.sh <git-sha>"
