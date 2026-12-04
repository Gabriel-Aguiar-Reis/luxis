# Infraestrutura do Luxis (Terraform / AWS)

Região padrão: `us-east-2`. Repositório público: nada de segredo, ID de conta, `*.tfstate` ou `*.tfvars` aqui.

## Perfis (`deployment_profile`)

| Perfil | O que cria | Custo |
|---|---|---|
| `free` (padrão) | ECR `luxis-backend`, grupos de log, parâmetros SSM Standard, Cognito (tier LITE), SES (identidades + configuration set + política `luxis-ses-send`) | Zero (dentro do free tier) |
| `standard` | tudo do `free` + network, database, backend, frontends, dns, monitoring | Pago. **Só com ordem explícita do Gabriel.** |

### free × standard, módulo a módulo

| Módulo | `free` | `standard` |
|---|---|---|
| `base`, `auth`, `email` | sim | sim |
| `network` | não | VPC `10.20.0.0/16`, 2 subnets públicas + 2 privadas, IGW, **sem NAT**, SGs `alb`/`app`/`db`, flow logs opcionais (`enable_flow_logs`) |
| `database` | não | RDS Postgres 16 `db.t4g.micro`, 20 GB gp3, privado, SSL obrigatório, backup 7 dias, senha no Secrets Manager |
| `backend` | não | ECS Fargate ARM64 (512/1024), ALB, autoscaling 1-2, tarefa avulsa `luxis-migrate`, KMS `alias/luxis-cpf`, parâmetro `/luxis/prod/jwt-secret` |
| `frontends` | não | `frontend_hosting = "ecs"` (padrão) ou `"amplify"` |
| `dns` | não | só com `domain_name`: zona, ACM, alias `api`, DKIM do SES (+ `app`/apex/`www` no modo ecs) |
| `monitoring` | só os Budgets (se `enable_budgets`) | SNS `luxis-alerts` + 5 alarmes + Budgets (se `enable_budgets`) |

Teste dos perfis (sem AWS): `terraform -chdir=infra/envs/prod init -backend=false && terraform -chdir=infra/envs/prod test`
(`envs/prod/tests/profiles.tftest.hcl`, `command = plan` com `mock_provider`).

## Decisões do standard

- **R1 (Amplify x ECS).** A documentação do Amplify ("SSR supported features") confirma Next.js 15.5.15+ (16.2+ recomendado) e roda o
  código de servidor em **Node.js 24**. O repositório exige **Node >= 26.8.2** (`package.json` raiz) e não há confirmação de suporte
  a Node 26 no build do Amplify, nem de que esse "novo Amplify" seja gerenciável por `aws_amplify_app`. Por isso o padrão é
  `frontend_hosting = "ecs"` (plano B: um serviço Fargate por app no cluster do backend, regras por host no ALB, ECR `luxis-admin` e
  `luxis-site`). Custo extra estimado: US$ 15-25/mês. O modo `"amplify"` está pronto (`WEB_COMPUTE`, `appRoot` de monorepo, branch
  `main` sem auto-build) para quando houver confirmação. O token do GitHub (`github_access_token`, sensível) entra por
  `TF_VAR_github_access_token`, nunca em arquivo versionado. No modo ecs sem `domain_name` os serviços de front-end não são criados
  (regra por host exige domínio). No modo amplify, apex/`www`/`app` são criados pelo próprio Amplify na zona Route 53.
- **KMS do CPF** mora no módulo `backend` (`aws_kms_key` com rotação e `prevent_destroy`, alias `alias/luxis-cpf`), só no standard.
- **`prevent_destroy`** no RDS e na chave KMS: voltar de `standard` para `free` (count 1 -> 0) **falha de propósito**. Para voltar é
  preciso agir à mão: tirar o recurso do estado (`terraform state rm`) ou remover o `prevent_destroy` num commit consciente, após
  conferir o snapshot final (`luxis-db-final`). O ALB também tem `enable_deletion_protection`.
- **Sem HTTPS sem domínio:** sem `domain_name` não há certificado ACM; o ALB só tem o listener HTTP 80 (provisório).
- **Migração:** tarefa avulsa `luxis-migrate` (`aws ecs run-task`), nunca no boot do contêiner.
- **Banco no backend:** em produção o backend lê `DATABASE_URL`. A task definition passa `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e
  o segredo `DB_PASSWORD` (`<arn>:password::`); o backend precisa aceitar isso (ajuste da tarefa 0.11).
- Os nomes de variáveis de ambiente de Cognito (`COGNITO_*`) e CPF (`CPF_KMS_KEY_ID`, `CPF_HASH_KEY`, `CPF_VAULT_KEY`) são os adotados
  pela infra; o backend deve ler esses nomes (ou o Terraform é ajustado).
- **Alarmes e SNS:** o tópico usa `alias/aws/sns`, como pedido. O CloudWatch pode não conseguir publicar em tópico cifrado só com a chave
  gerenciada da AWS (exige chave própria com permissão ao serviço `cloudwatch.amazonaws.com`): validar o envio no primeiro apply.
- **Budgets:** US$ 20 e US$ 90 mensais, avisos em 50/80/100% real e 100% previsto, só por e-mail (sem `budget actions`).
- **Custo:** sem NAT, Container Insights, Performance Insights, Multi-AZ, WAF, Shield, GuardDuty; flow logs desligados por padrão.

## Estrutura

- `bootstrap/`: aplicado uma vez, com estado **local** (não versionado). Cria o bucket de estado
  (versionado, SSE-KMS com chave gerenciada pela AWS, sem acesso público, TLS obrigatório) e o
  provedor OIDC do GitHub com o papel `luxis-github-actions` (sem chave de longa duração).
- `envs/prod/`: composição dos módulos. Estado remoto no S3 com trava nativa (`use_lockfile`, sem DynamoDB).
- `modules/`: `base`, `auth`, `email` (free) e `network`, `database`, `backend`, `frontends`, `dns`, `monitoring` (standard; escritos e validados, nunca aplicados).
- `scripts/free-guard.sh`: guarda do free tier (ver abaixo).

## Como rodar

1. Bootstrap (uma vez):
   ```sh
   cd infra/bootstrap
   terraform init && terraform apply
   terraform output state_bucket_name
   ```
2. Backend de `envs/prod`: copie `backend.hcl.example` para `backend.hcl` (ignorado pelo git) e ponha o nome do bucket.
   ```sh
   cd infra/envs/prod
   terraform init -backend-config=backend.hcl
   terraform plan -out=tfplan
   ```
3. Guarda do free tier, antes de qualquer `apply` no perfil `free`:
   ```sh
   terraform show -json tfplan > plan.json
   ../../scripts/free-guard.sh plan.json
   terraform apply tfplan
   ```

Variáveis (passe por `-var` ou um `terraform.tfvars` local, ignorado pelo git): `deployment_profile`,
`enable_budgets`, `domain_name`, `alert_email`, `ses_test_recipients`, `site_enabled`, `github_repository`,
`frontend_hosting`, `github_access_token`, `enable_auto_build`, `app_port`, `image_tag`, `enable_flow_logs`.

## Guarda do free tier

`scripts/free-guard.sh <plan.json>` (requer `jq`) falha se o plano cria/atualiza algo fora de
`aws_s3_*`, `aws_iam_*`, `aws_cognito_*`, `aws_sesv2_*`, `aws_ses_*`, `aws_ecr_*`,
`aws_cloudwatch_log_group`, `aws_ssm_parameter` e `random_*`; ou se houver SSM fora do tier `Standard`
ou user pool do Cognito fora de `LITE`/`ESSENTIALS`. Ações `delete`, `no-op` e `read` são ignoradas.
Teste: `infra/scripts/free-guard.test.sh`.

## Validação local (sem tocar a AWS)

```sh
terraform fmt -check -recursive infra
terraform -chdir=infra/envs/prod init -backend=false && terraform -chdir=infra/envs/prod validate
terraform -chdir=infra/bootstrap init -backend=false && terraform -chdir=infra/bootstrap validate
terraform -chdir=infra/envs/prod test
(cd infra && tflint --init && tflint --recursive)
checkov -d infra --quiet --compact
```

Os `.terraform.lock.hcl` de `bootstrap/` e `envs/prod/` são versionados
(`terraform providers lock -platform=darwin_arm64 -platform=linux_amd64`).

## O que NUNCA fazer

- `terraform destroy` (o bucket de estado, o user pool do Cognito e o OIDC têm `prevent_destroy`/proteção; não contorne).
- Aplicar com `deployment_profile=standard` sem ordem do Gabriel (gera custo).
- Commitar `backend.hcl`, `*.tfvars`, `*.tfstate`, `*.tfplan` ou `plan.json`.
- Usar chave de acesso de longa duração no CI (use o papel OIDC).
- Habilitar SES de produção/SMS no Cognito no perfil free (SES em sandbox só entrega a endereços verificados).
