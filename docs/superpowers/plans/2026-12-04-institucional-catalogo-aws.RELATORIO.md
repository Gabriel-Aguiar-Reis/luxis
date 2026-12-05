# Relatório final — Institucional + catálogo + contas na AWS

Branch de integração: `feat/institucional-catalogo-aws` (nada foi para `main`; sem push). Tags: `fase-0-pronta`, `fase-1-pronta`, `fase-2-pronta`.

## O que foi entregue
- **Infra (Terraform, us-east-2):** perfil `free` aplicado (bootstrap com 11 recursos e `envs/prod` com 19; sem VPC/RDS/ECS/ALB/NAT; replan sem drift); perfil `standard` escrito e validado, nunca aplicado. Custo do standard na borda de US$ 90/mês com ECS.
- **Backend:** catálogo público, configurações do site, contas de clientes (Cognito via BFF, cookies httpOnly), CPF (hash cego + cifra + máscara), geocodificação, leads com roteamento à revendedora mais próxima (fallback administração), carteira N:N compartilhada, retenção/exclusão/exportação (LGPD), 15 migrações.
- **Site público (`site/`, porta 3002):** páginas institucionais, catálogo/SEO, contas (`/conta/*`), "Quero esta peça" com abertura do WhatsApp.
- **Admin:** publicação de catálogo, configurações do site, leads (atribuição/distância/busca), clientes (somente leitura), opt-in e localização das revendedoras.
- **Segurança:** revisão por agente independente; 3 altos e 5 médios corrigidos (ver STATE, tarefa 2.12); dependências sem high/critical de runtime.

## Verificação
Backend 919/919 com Postgres real (`--maxWorkers=1`), frontend 321, site 239, builds do admin e do site, `api:check` limpo, drift só nas 3 FKs de linha de base, `terraform validate`/`test`, ponta a ponta por HTTP, Lighthouse e mobile-check.

## Não verificado
Navegador real com formulários (foco, contraste, pop-up do WhatsApp); Cognito, KMS e Amazon Location reais; ALB com `X-Forwarded-For` real; `cognito-local` em container (Docker fora por disco, H12).

## Pendências (nenhuma bloqueia o modo teste)
- **Humanas:** H2 domínio, H3 SES produção, H4 textos legais (11 `[A PREENCHER]`), H5 WhatsApp real, H6 fotos da marca, H8 merge em `main`, H9–H11 ações AWS (orçamentos, upgrade, standard), H12 `docker builder prune -f`, MFA do raiz (risco aceito).
- **Técnicas:** `SITE_PROXY_SECRET` no Terraform; Dockerfiles e deploy do admin/site (modo `ecs`); índice do Amazon Location e `LOCATION_PLACE_INDEX`; política da chave `alias/luxis-cpf` com `EncryptionContext`; `CORS_ORIGINS` do Terraform com a origem do site; `CUSTOMER_PURGE_ENABLED`/`LEAD_RETENTION_ENABLED` no Terraform; B6 (id da cliente no contexto de cifra); `sales.customer_id` sem FK; versão do consentimento não gravada; `orval` em `site/package.json`; fixar versão do checkov; reconferir custo (`infracost` sem chave) antes do H11; 7 moderate do `exceljs` (só downgrade major oferecido).
