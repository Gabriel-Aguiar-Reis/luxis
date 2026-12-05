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

## Depois do fechamento (2026-12-05): o que a sessão interativa acrescentou
- **Admin, página Catálogo (`/home/catalog`, só ADMIN):** virou previewer/curadoria do site (abas Destaques, Catálogo, Peça, Fora do site e Lista), com as regras de visibilidade e ordem do site em `frontend/src/lib/catalog-preview.ts`, reordenar por arrastar ou botões, celular/computador, abas e rodapé fixos, aparelho rolável por dentro e combobox com busca (`components/ui/combobox.tsx`). Tour (2 passos) e Ajuda ("Catálogo do site" e itens da Fase 2) atualizados.
- **Site:** `middleware` migrado para `src/proxy.ts` (Next 16); fotos placeholder do seed sem texto (`picsum.photos`, liberado por padrão em dev no `next.config.ts`); sem a dica de login o site não consulta `/auth/session` (some o 401 anônimo do console).
- **Dev:** o volume `node_modules` do container pode ficar incompleto se um `npm ci` for interrompido (Docker travado). Reparo: `docker compose stop backend`, `docker compose run --rm deps`, `docker compose --profile app up -d --wait backend`. `agentRules: false` e `experimental.agentUpgrade: false` nos dois `next.config.ts` (o Next recriava `AGENTS.md`).

## PARA A PRÓXIMA SESSÃO (o usuário vai abrir uma sessão nova para seguir daqui)
Ler primeiro este arquivo, o `STATE.md` e a memória `luxis-plano-institucional-catalogo-aws`. O plano está `DONE`; o que segue é acabamento e produção, nesta ordem sugerida:
1. **Verificar no navegador o que só tem teste automatizado:** previewer do Catálogo (aba Peça, arrastar e soltar com o mouse, combobox abrindo para cima sobre o rodapé fixo, janela larga e 390 px), cartão do tour com 12 passos, abas fixas, formulários do site (foco, contraste, pop-up do WhatsApp).
2. **Tour e Ajuda:** o tour não cobre Leads, Clientes nem Configurações do site; a Ajuda não explica o status "Expirado" dos leads (14 dias sem andamento).
3. ~~**Dev:** `site/` no `docker-compose.yml`, `dev:up`/`dev:urls`/`dev:logs` e script `dev:repair`.~~ Feito: `npm run dev:up` sobe admin (3001), site (3002) e o resto.
4. **Infra (Terraform):** `SITE_PROXY_SECRET` (criar no SSM e injetar no backend e no site; `TRUST_PROXY_HOPS` ≥ 2 se houver CDN na frente do site); `CORS_ORIGINS` com a origem do site; `CUSTOMER_PURGE_ENABLED`/`LEAD_RETENTION_ENABLED`; índice do Amazon Location e `LOCATION_PLACE_INDEX`; política da chave `alias/luxis-cpf` aceitar `EncryptionContext`; Dockerfiles e deploy do admin e do site (modo `ecs`).
5. **Segurança/dados:** B6 (id da cliente no contexto de cifra do CPF; `docs/LGPD.md` lacuna 15); versão do consentimento gravada; FK em `sales.customer_id`; telefone anonimizado `00000000000`; assistente ainda vê e-mail/telefone das usuárias; 7 moderate do `exceljs`.
6. **Pequenos:** declarar `orval` em `site/package.json`; fixar versão do checkov; ordenar leads por status no admin (só existe no backend); UF do cadastro como combobox (opcional); site só em pt-BR.
7. **Reconferir antes do H11:** custo do `standard` (US$ 88–92; `infracost` sem chave).
8. **Nunca verificado de verdade:** Cognito, KMS e Amazon Location reais; `cognito-local` em container; ALB com `X-Forwarded-For` real.

**Com o usuário (não fazer sem ele):** push e PR em rascunho, merge em `main` (H8), domínio (H2), SES produção (H3), textos legais (H4, 11 `[A PREENCHER]`), WhatsApp real (H5), fotos da marca (H6), ações AWS H9–H11 (orçamentos, upgrade, `standard`), `docker builder prune -f` (H12), MFA do raiz (risco aceito).
