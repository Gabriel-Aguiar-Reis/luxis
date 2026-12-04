# Infraestrutura do Luxis (Terraform / AWS)

Região padrão: `us-east-2`. Repositório público: nada de segredo, ID de conta, `*.tfstate` ou `*.tfvars` aqui.

## Perfis (`deployment_profile`)

| Perfil | O que cria | Custo |
|---|---|---|
| `free` (padrão) | ECR `luxis-backend`, grupos de log, parâmetros SSM Standard, Cognito (tier LITE), SES (identidades + configuration set + política `luxis-ses-send`) | Zero (dentro do free tier) |
| `standard` | tudo do `free` + network, database, backend, frontends, dns, monitoring | Pago. **Só com ordem explícita do Gabriel.** |

Os módulos `network`, `database`, `backend`, `frontends`, `dns` e `monitoring` são esqueletos
(preenchidos nas tarefas 0.2, 0.3, 0.4, 0.5, 0.7 e 0.9) e têm `count = 0` no perfil `free`.

## Estrutura

- `bootstrap/`: aplicado uma vez, com estado **local** (não versionado). Cria o bucket de estado
  (versionado, SSE-KMS com chave gerenciada pela AWS, sem acesso público, TLS obrigatório) e o
  provedor OIDC do GitHub com o papel `luxis-github-actions` (sem chave de longa duração).
- `envs/prod/`: composição dos módulos. Estado remoto no S3 com trava nativa (`use_lockfile`, sem DynamoDB).
- `modules/`: `base`, `auth`, `email` (completos) e os esqueletos acima.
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
`enable_budgets`, `domain_name`, `alert_email`, `ses_test_recipients`, `site_enabled`, `github_repository`.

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
