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

## Sessão de 2026-12-05 (acabamento): o que foi feito
Itens 1 a 7 da lista anterior, em 4 commits na branch (sem push).
- **Navegador (item 1):** conferidos no Chrome o cartão do tour com 15 passos (cabe), as abas e o rodapé fixos do Catálogo, o combobox (abre para cima sobre o rodapé e filtra) e o cadastro da cliente no site (foco por teclado visível, sem erro no console). Achado e corrigido: no passo Leads do tour o item do menu ficava cortado pelo rodapé da sidebar; `use-tour-target.ts` agora rola o contêiner até o alvo ficar inteiro.
- **Tour e Ajuda (2):** passos Leads, Clientes e Configurações do site; Ajuda explica Expirado (regra real: só lead Novo com mais de 14 dias; Contatado não expira; apagado com 24 meses).
- **Dev (3):** site no `docker-compose.yml`, `npm run dev:up` sobe tudo, `dev:repair`.
- **Terraform (4, 6, 7):** `SITE_PROXY_SECRET` (SSM), CORS com o site, flags de purge/retenção, índice do Amazon Location, política KMS exigindo `purpose` no contexto, Dockerfiles do admin e do site e deploy `ecs` no `standard`, checkov 3.4.14. Custo do `standard` reconferido: US$ 86,5 a 96/mês (premissas em `docs/AWS-ATIVACAO.md` 5.1). Nada aplicado.
- **Segurança e dados (5, 6):** B6 (contexto de cifra com `customer_id`, `v2:`/`v2k:`, `npm run cpf:reencrypt`), versão do consentimento, FK `sales.customer_id`, telefone anonimizado único, assistente sem e-mail/telefone das usuárias, `exceljs` sem avisos (overrides), leads ordenáveis por status, `orval` no `site/package.json`.

## Segunda passada (2026-12-05): os 5 passos restantes
- **Navegador:** conferidos no Chrome o previewer em janela larga (Computador), a aba Peça, arrastar e soltar de verdade (ordem muda e volta, aviso "Ordem atualizada."), os passos Clientes e Configurações do site do tour (alvos inteiros dentro da sidebar), o fluxo anônimo de "Quero esta peça" (vai para o login com `next` da peça) e o contraste de Entrar, Criar conta e página da peça (sem falhas). `dev:mobile-check` (390 px) agora cobre o previewer, Leads, Clientes, Configurações do site e `/conta/*`, sem problemas (o auditor passou a medir controles dentro de `<label>` pela altura do rótulo). O pop-up do WhatsApp não existe por desenho: o sucesso mostra o link "Abrir o WhatsApp", tocado pela cliente.
- **CI das imagens:** `.github/workflows/deploy-frontends.yml` (desativado por `DEPLOY_FRONTENDS_ENABLED`); o papel OIDC do bootstrap agora aceita os ECRs `luxis-admin` e `luxis-site` (código pronto, falta `apply` no bootstrap).
- **UF:** o campo do cadastro de revendedora (admin) virou combobox com busca por sigla ou nome, com testes. O site não tem campo UF.
- **Roteiro com a AWS real:** `docs/AWS-ATIVACAO.md` seção 12 (Cognito, KMS, ordem do `cpf:reencrypt`, Amazon Location, ALB, deploy).

## Modelos com preços agrupados — parte 1 (2026-12-05)
Spec: `docs/superpowers/specs/2026-12-05-modelos-precos-agrupados-design.md`; plano: `docs/superpowers/plans/2026-12-05-modelos-precos-agrupados.md`.
- **Um modelo por (nome, categoria):** migração `1789080800000` une os duplicados (sobra o publicado; depois o de mais peças; depois a peça mais antiga), repontando `products`, `leads` e `product_model_images`, e grava `product_model_merges` (id/slug antigos, URLs de imagem que passaram de 10). A chave (`identity_key`) é calculada por gatilho no Postgres (mesma tabela de acentos do TS) e há índice único com a categoria. No banco de dev: 998 modelos viraram 70, com as 21.838 peças e os 16 leads preservados. `down` não desfaz a união.
- **Lote:** `ProductEntryResolver` usa `findOrCreate` (insert com `ON CONFLICT DO NOTHING` e releitura), sem duplicata nem com chamadas simultâneas.
- **Preços:** `GET /product-models/prices` (admin e assistente, nunca traz custo): faixa e uma linha por preço (quantidade, lotes, fornecedores, última chegada), sobre as peças em estoque (`CATALOG_AVAILABLE_STATUSES`) ou, sem estoque, sobre todas.
- **Admin:** coluna "Faixa das peças" e seção "Preços das peças" no painel de detalhe; "Preço sugerido" virou "Preço de tabela" (aviso, sem bloquear, quando sai da faixa); o novo modelo avisa nome repetido e oferece "Usar o existente"; o seletor de peças mostra a faixa no card do grupo.
- **Site:** link antigo de modelo unido resolve para o que sobrou e redireciona (308) para o slug atual.
- **Fora de escopo (parte 2):** custo de banho/rebanho, peso, milésimos, metal-base, margem. FK em `products.model_id` ficou de fora (opcional na spec).

## PARA A PRÓXIMA SESSÃO
Resta, e só com a AWS real ou com você:
1. **Ordem do KMS:** rodar `prod:cpf:reencrypt` em produção e só então acrescentar `customer_id` em `cpf_kms_required_context_keys` (seção 12 do `AWS-ATIVACAO.md`).
2. **Aplicar o bootstrap** (política do papel OIDC) antes de ligar `DEPLOY_FRONTENDS_ENABLED`.
3. **Nunca verificado de verdade:** Cognito, KMS e Amazon Location reais; ALB com `X-Forwarded-For` real; cobertura de CEP do Esri no Brasil (alternativa `Here`). Roteiro pronto.
4. **Decisões tomadas em 2026-12-05:** o site fica só em pt-BR (sem tradução); a assistente passa a ver o telefone das usuárias (continua sem e-mail e sem endereço residencial); `phone` anulável fica para depois (hoje a anonimização usa um marcador por cliente e funciona).

**Com o usuário (não fazer sem ele):** push e PR em rascunho, merge em `main` (H8), domínio (H2), SES produção (H3), textos legais (H4, 11 `[A PREENCHER]`), WhatsApp real (H5), fotos da marca (H6), ações AWS H9–H11 (orçamentos, upgrade, `standard`), `docker builder prune -f` (H12), MFA do raiz (risco aceito).
