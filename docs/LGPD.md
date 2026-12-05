# LGPD: mapa de dados, direitos, retenção e incidentes

> **Rascunho — pendente de revisão por profissional habilitado (H4); não constitui aconselhamento jurídico.**
> Este documento descreve **o que o código faz hoje** (conferido em 2026-12-05 na branch `task/2.11-lgpd`, sobre a integração até a tarefa 2.7). As **bases legais são PROPOSTAS** para o jurídico validar. Onde falta informação que só a administração tem, o texto usa `[A PREENCHER: ...]`.

Textos públicos derivados deste documento: `site/src/content/legal/privacy.ts`, `terms.ts` e `consent.ts` (versão `CONSENT_VERSION = '2026-12-rascunho'`). Lista dos marcadores: `site/PLACEHOLDERS.md`.

**Escopo.** Dados da cliente do site e da cliente cadastrada por revendedora (`customers`). Dados de revendedoras e do painel entram só na medida em que cruzam com a cliente (seção 2, últimas linhas).

**Situação das tarefas citadas.** 2.3 (cofre de CPF), 2.4 (autenticação), 2.5 (perfil e direitos), 2.6 (localização da revendedora) e 2.7 (carteira) estão integradas. **2.8 (leads e roteamento) NÃO está nesta branch**: tudo que toca `leads` abaixo vem dos ADR-3 e ADR-4 e está marcado **PENDENTE (2.8)**. A interface da cliente (2.9) também não existe ainda: os direitos abaixo funcionam pela API (`/public/v1/me`).

## 1. Papéis

| Papel | Quem | Observação |
|---|---|---|
| Controlador | `[A PREENCHER: razão social]`, CNPJ `[A PREENCHER: CNPJ]`, endereço `[A PREENCHER: endereço]` | A marca. Papel a confirmar pelo jurídico (H4). |
| Encarregado (DPO) | `[A PREENCHER: nome do encarregado]` | Canal: `[A PREENCHER: e-mail do canal do titular]`. |
| Operadores | AWS (Cognito, SES, KMS, Amazon Location, RDS, ECS, CloudWatch, SSM), ViaCEP | Seção 5. |
| Cloudinary | Imagens do catálogo | Não recebe dado de cliente. |
| Revendedora | Recebe nome e telefone da cliente (lead ou carteira) | **Pergunta aberta para o H4:** a revendedora é controladora própria do que recebe/lança (cliente cadastrada à mão) ou operadora da marca? |

## 2. Mapa de dados

Colunas e rotas conferidas em `backend/src/modules/customer`, `customer-auth`, `shared/infra/persistence/typeorm/customer` e nas migrações `1789080200000` (clientes) e `1789080300000` (usuárias). "Admin" inclui a administração; "assistente" é o perfil interno de apoio.

| Dado | Finalidade | Base legal PROPOSTA (art. 7º) | Onde fica | Quem acessa | Prazo | Como sai / é apagado |
|---|---|---|---|---|---|---|
| E-mail | Entrar na conta; códigos de confirmação e recuperação | Execução de contrato / procedimentos preliminares (V) | Cognito (user pool de clientes) e `customers.email` (citext, único) | A cliente; admin vê o e-mail; assistente e revendedora **não** | Conta ativa. Não confirmada: **7 dias** | `GET /me/export`; `DELETE /me` apaga no Cognito e zera `email` na anonimização |
| Senha | Autenticar | Execução de contrato (V) | **Só no Cognito.** O backend a recebe em trânsito (BFF) e não a grava; `password` está no redact dos logs | Ninguém | Conta ativa | Some com a conta no Cognito |
| Nome | Identificar a cliente; mostrar à revendedora | Execução de contrato / proc. preliminares (V) | `customers.name` | Admin, assistente; revendedora (carteira ou lead) | Conta ativa | Exportação; anonimização vira `Cliente removida`, ou a linha é apagada |
| Telefone | Contato da revendedora por WhatsApp | Execução de contrato / proc. preliminares (V) | `customers.phone` | Idem nome | Conta ativa | Exportação; anonimização vira `00000000000` (lacuna 3) |
| CPF | Identificar com segurança, evitar duplicidade, vincular cadastro antigo da mesma pessoa | **Legítimo interesse (IX)** (prevenção a duplicidade/fraude) ou execução de contrato. **O H4 deve decidir se o CPF é necessário**: hoje o perfil só fica `ACTIVE` com CPF (lacuna 8) | `customers.cpf_cipher` (AES-256-GCM, formato `v1:`; KMS em produção, chave local no perfil `free`), `cpf_hash` (HMAC-SHA256, único parcial, só para busca) e `cpf_mask` (`***.***.***-NN`) | Ninguém decifra, **exceto `GET /me/export` da própria cliente**. Admin e assistente veem a máscara; revendedora não vê CPF | Conta ativa | Exportação (decifrado só para ela); anonimização zera os três campos |
| CEP | Achar a revendedora mais próxima | Execução de contrato / proc. preliminares (V) | `customers.cep` (8 dígitos, **em texto**, sem cifra) | A cliente (perfil e exportação). Nenhuma outra resposta o devolve (campo fora das visões de admin, assistente e revendedora) | Conta ativa | Exportação; anonimização zera |
| Coordenadas aproximadas | Roteamento por distância | Idem CEP | `customers.lat`/`lng`, arredondadas a **2 casas (≈ 1 km)** | Só o backend; a cliente vê na exportação (`approximateLocation`); nunca em endpoint público | Conta ativa | Exportação; anonimização zera |
| Aceite dos termos | Prova do aceite | Cumprimento de obrigação legal / exercício regular de direitos | `customers.terms_accepted_at` (**só a data; a versão do texto não é gravada**: lacuna 5) | A cliente; admin | Conta ativa | Exportação; anonimização zera |
| Consentimento de novidades | Enviar novidades por e-mail (**ainda não existe envio**: lacuna 6) | **Consentimento (I)** | `customers.marketing_consent` e `marketing_consent_at` | A cliente; admin | Até a revogação ou a exclusão | Revogável em `PATCH /me`; exportação; anonimização zera |
| Pedidos de peça (leads) **PENDENTE (2.8)** | Ligar a cliente à revendedora e acompanhar o contato | Execução de contrato / proc. preliminares (V) | `leads`: `code`, `customer_id`, `product_model_id`, `reseller_id` (nulo = administração), `assigned_by`, `distance_km` (interna), `status`, `wa_opened_at`, datas | Revendedora atribuída (**nome e telefone da cliente; nunca CPF, e-mail ou CEP**); admin | **24 meses** (ADR-4b) | Exportação (`leads`, via `ExportContributor`); apagados com a linha da cliente; purge dos antigos (seção 4) |
| Vendas ligadas à cliente | Registro financeiro da revendedora | Obrigação legal / exercício regular de direitos (II, VI) | `sales.customer_id` (**sem chave estrangeira**: lacuna 4) | Revendedora dona da venda; admin | `[A PREENCHER: prazo de guarda dos registros de venda]` | A linha da cliente é **anonimizada**, não apagada, quando há venda ou carteira |
| Cliente lançada por revendedora (`LEGACY`) | Carteira da revendedora | Legítimo interesse / execução de contrato (a confirmar; ver papéis) | `customers` (nome, telefone) e `customer_portfolio_customers` | Revendedora da carteira; admin; assistente | Enquanto estiver em alguma carteira | Revendedora remove da própria carteira; a linha só some se `LEGACY` e sem outra carteira |
| Registros técnicos (IP, navegador, rota, status) | Segurança e diagnóstico | Legítimo interesse (IX); **H4 avalie a guarda de registros de acesso do Marco Civil da Internet** | CloudWatch Logs do backend e dos sites (`log_retention_days`, padrão **30 dias**). Pino omite `cpf`, `email`, `phone`, `authorization`, `cookie`, `password`, `code`, tokens (**não** omite `cep` nem nome: lacuna 1) | Equipe técnica | 30 dias | Expira sozinho |
| Limitadores de taxa | Conter abuso | Legítimo interesse (IX) | **Memória** do processo; chaves por SHA-256 com sal do processo (nem `sub` nem IP em claro) | Ninguém | Janelas de até 1 h; somem ao reiniciar | Automático |
| Cookies `luxis_session` e `luxis_refresh` | Manter a sessão | Estritamente necessários (execução de contrato) | Navegador da cliente: `httpOnly`, `sameSite=lax`, `secure` (menos em dev/teste). Sessão: `path=/`, vida do token de acesso (`expiresIn` do Cognito, 3600 s se o Cognito não informar). Refresh: `path=/public/v1/auth`, **30 dias** | Só o backend | Sessão ≈ 1 h; refresh 30 dias | `POST /auth/logout` revoga o refresh e limpa os cookies |
| Cópias de segurança do banco | Recuperação | Legítimo interesse (IX) | RDS (`backup_retention_period = 7`, perfil `standard`) | Operação | **7 dias** | Expira; dado apagado persiste na cópia até lá |
| Revendedora: residência, telefone, e-mail | Cadastro e roteamento | Execução de contrato | `users` (residência é **uma string única**: `rua, nº - bairro, cidade - UF, CEP, país`); `lat`/`lng`, `leads_opt_in`, `last_lead_at` (2.6) | O próprio usuário e admin veem lat/lng, opt-in e último lead; **`GET /users` ainda mostra a residência a outras revendedoras** (lacuna 7) | Vínculo ativo | Fora do escopo desta tarefa |

Não há cookie de publicidade nem de análise no `site/` (busca por `gtag`, `analytics` e `document.cookie` em `site/src` sem ocorrências).

## 3. Direitos do titular: como a cliente exerce cada um hoje

Todas as rotas são sobre a conta do token (`sub`), sem id na URL (sem IDOR), com `Cache-Control: no-store` nas respostas de dados. Hoje só existe a API; a interface do site é a tarefa 2.9.

| Direito (art. 18) | Como funciona hoje | O que falta |
|---|---|---|
| Confirmação e acesso | `GET /public/v1/me` (perfil, CPF só mascarado) e `GET /public/v1/me/export` (JSON com perfil, CPF decifrado, consentimentos, localização aproximada e, na 2.8, `leads`). Limite de **3 exportações por hora** por conta e 20 por hora por IP | Botão no site (2.9). `leads` na exportação depende da 2.8 (hoje devolve lista vazia). Não lista **quem recebeu** os dados (revendedoras) |
| Correção | `PATCH /me` (nome, telefone, CEP). Trocar CPF já definido **não é permitido** pela API (409 genérico) | Canal do encarregado para troca de CPF (processo manual ainda não definido) |
| Eliminação | `DELETE /public/v1/me` (10 por hora). **Cognito primeiro**: se falhar, 502 e nada muda no banco, a cliente repete. Depois: com venda ou carteira, **anonimiza** (`name = Cliente removida`, `phone = 00000000000`, `email`, `cpf_*`, `cep`, `lat`, `lng`, `cognito_sub`, consentimentos zerados, `status = DELETED`); sem venda nem carteira, **apaga a linha**. Idempotente | Leads da cliente anonimizada: decisão da 2.8 (ADR-4c prevê apagar os leads só quando a linha é apagada). Backups de até 7 dias |
| Portabilidade | O JSON da exportação | Formato estruturado documentado só pelo OpenAPI |
| Retirada do consentimento de novidades | `PATCH /me` com `marketingConsent: false` (grava a nova data) | Interface (2.9); nenhum envio existe ainda |
| Informação sobre compartilhamento | Política de privacidade (rascunho) | Texto revisado e publicado (H4) |
| Oposição / revisão de decisão automatizada | **Sem fluxo.** O roteamento da 2.8 é automático (distância, estoque, opt-in); o texto o descreve nos Termos | H4 decide se exige canal de revisão |
| Pedido que a API não cobre | **Sem canal operacional**: depende de `[A PREENCHER: e-mail do canal do titular]` e de um procedimento interno (quem atende, prazo `[A PREENCHER]`, registro dos pedidos) | Administração |

## 4. Retenção: rotinas reais

| Dado | Prazo | Rotina | Estado |
|---|---|---|---|
| Contas não confirmadas | **7 dias** (`PURGE_AFTER_DAYS = 7`) | `CustomerAccountPurgeService` (`backend/src/modules/customer-auth/application/services/customer-account-purge.service.ts`): `setInterval` iniciado no `onModuleInit`, primeira execução 1 min após subir e depois **a cada 24 h**; lista as contas não confirmadas há mais de 7 dias no Cognito e as apaga, **até 100 por execução** (`PURGE_BATCH_LIMIT`; o excedente fica para o dia seguinte). Liga com `CUSTOMER_PURGE_ENABLED` (`true`/`false`); sem a variável, **só em produção**. O log traz só contagens: `Remoção de contas não confirmadas: N removidas, M falhas` | **Integrada (2.4)** |
| Leads | **24 meses** (ADR-4b) | Purge de leads antigos, a cargo da 2.8 | **PENDENTE (2.8)**: não existe na branch. Falta: a rotina (e a variável que a liga), teste, linha de log só com contagem e confirmar o prazo com o H4 |
| Registros técnicos | 30 dias | `retention_in_days` dos grupos do CloudWatch (Terraform) | Em vigor (infra) |
| Backups do RDS | 7 dias | `backup_retention_period = 7` (perfil `standard`) | Em vigor no `standard` |
| Conta confirmada | Enquanto existir | Só sai por `DELETE /me` | Sem expiração por inatividade (lacuna 9) |

Limite das rotinas: rodam **dentro do processo do backend**, uma vez por dia por tarefa ECS. Com mais de uma tarefa, cada uma executa o purge (idempotente, sem dano). Se o processo reiniciar com frequência, a janela de 1 minuto e o timer de 24 h recomeçam. Como conferir e desligar: `docs/OPERATIONS.md`, seção "Retenção de dados da cliente".

## 5. Operadores e transferência internacional

| Operador | O que recebe | Região | Observação |
|---|---|---|---|
| AWS Cognito | E-mail, senha, status de confirmação | `us-east-2` (Ohio, EUA) | Pool só de clientes; esquema quase imutável |
| AWS SES | E-mail e conteúdo dos e-mails de conta | `us-east-2` | Hoje o pedido de saída do sandbox declara **só e-mail transacional, sem marketing** (`docs/OPERATIONS.md`): se as novidades forem enviadas, esse pedido e o texto precisam mudar |
| AWS KMS | Chave de dados do CPF (`alias/luxis-cpf`, `EncryptionContext {purpose: luxis-cpf}`); o CPF em claro não vai ao KMS | `us-east-2` | Perfil `standard`; no `free` o cofre usa AES-GCM com chave em SSM |
| Amazon Location | Texto de endereço montado a partir do CEP (bairro, cidade, UF); **sem nome, e-mail ou telefone** | `us-east-2` | Sem índice configurado, cai no centroide da UF |
| ViaCEP (`viacep.com.br`) | Só o CEP, na URL | Terceiro fora da AWS; país não verificado | **Não é operador contratado**: serviço público sem contrato. H4 avalia se basta ou se convém trocar por base própria |
| AWS RDS, ECS, CloudWatch, SSM, Secrets Manager | Todos os dados do mapa | `us-east-2` | Hospedagem |

**Transferência internacional.** Os dados ficam em `us-east-2`, fora do Brasil. Base a definir pelo jurídico (art. 33): `[A PREENCHER: base legal da transferência internacional]`. Contrato e termos de proteção de dados da AWS: o H4 confere se cobrem este caso. Nenhum dado de cliente vai para Cloudinary.

## 6. Incidentes: esqueleto de plano de resposta

Esqueleto para a administração e o jurídico completarem. Nada aqui foi testado em exercício.

1. **Detectar e registrar.** Fontes: alarmes do CloudWatch (`docs/OPERATIONS.md`, "Se um alarme disparar"), relato de cliente ou revendedora, aviso da AWS. Quem recebe: `[A PREENCHER: responsável técnico]`. Registrar data, hora, quem viu, o que viu.
2. **Conter.** Revogar credenciais e tokens afetados (rotação de segredos: `docs/OPERATIONS.md`, "Rotacionar segredos"); desativar a rota ou o `CUSTOMER_PURGE_ENABLED` se for a causa; preservar logs (30 dias).
3. **Avaliar.** Quais dados, quantas titulares, risco de dano relevante. Pontos que variam o risco: CPF está cifrado (cifra e hash separados); CEP e nome **não** estão cifrados no banco; logs podem trazer CEP e nome (lacuna 1).
4. **Comunicar.** Se houver risco ou dano relevante: titulares e ANPD, com o prazo que a ANPD estabelecer (`[A PREENCHER: prazo e modelo de comunicação, conforme orientação do jurídico]`). Quem decide e assina: encarregado `[A PREENCHER]`.
5. **Corrigir e aprender.** Causa raiz, correção, teste de regressão, atualização deste documento e do mapa de dados.
6. **Registro permanente.** `[A PREENCHER: onde guardar o registro de incidentes]`.

## 7. Lacunas conhecidas (o código de hoje não resolve)

1. **Logs e CEP/nome (mitigado).** A lista de redact do Pino (`backend/src/shared/infra/logging/redact.config.ts`) agora também cobre `cep`, `name`, `surname`, `address`, `residence`, `lat` e `lng`, além de `cpf`, `email`, `phone`, credenciais e tokens; o filtro de exceções loga só o caminho (sem query string) e, em produção, não devolve a mensagem de erro não-HTTP ao cliente. O redact vale para as chaves listadas até 3 níveis; texto livre em mensagem de log continua fora do alcance dele.
2. **Backups.** Dado apagado permanece nas cópias do RDS por até 7 dias; não há rotina para reaplicar a exclusão após uma restauração.
3. **`phone` anonimizado como `00000000000`.** A coluna `customers.phone` é NOT NULL; o "telefone nulo" do ADR-4c virou esse valor. Várias clientes anonimizadas compartilham o mesmo telefone fictício (não identifica ninguém, mas atrapalha qualquer regra de unicidade ou limpeza por telefone). Corrigir exige migração.
4. **Vendas sem chave estrangeira.** `sales.customer_id` não tem FK para `customers`, então o banco não impede apagar uma cliente com venda: a proteção está só no código (`hasSales` e carteira decidem anonimizar em vez de apagar). Qualquer outro caminho de exclusão ignora isso.
5. **Versão do aceite não é gravada.** O backend guarda só a data (`terms_accepted_at`, `marketing_consent_at`). `CONSENT_VERSION` existe no site mas não chega ao banco: não há como provar qual texto a cliente viu. Exige coluna e campo novo em `PATCH /me`.
6. **Consentimento de novidades sem uso.** O dado é guardado e revogável, mas **não existe envio de novidades** nem lista de supressão própria. O texto de consentimento o declara como opcional e já sairá certo quando o envio existir. O pedido de saída do sandbox do SES declara que não há marketing.
7. **Listas de usuárias (mitigado).** `GET /users`, `/users/page` e `/users/pending`: a REVENDEDORA lista só a si mesma; a ASSISTENTE vê as demais sem `residence` (e-mail e telefone seguem visíveis a ela, pois o painel os usa para aprovar cadastros); o ADMIN vê tudo.
8. **CPF obrigatório para ativar o perfil** (`ACTIVE` exige CEP, CPF e aceite). O H4 deve avaliar se a finalidade justifica coleta obrigatória (minimização, art. 6º III).
9. **Sem expiração por inatividade** de conta confirmada, e sem rotina de leads (2.8) até a integração.
10. **Limites de taxa por processo.** Cada tarefa ECS tem o próprio contador; vários processos multiplicam o limite efetivo.
11. **Exportação sem lista de destinatários.** A cliente não vê para quais revendedoras o nome e o telefone foram.
12. **Vínculo com cliente antiga** (mesmo CPF, e-mail verificado): a cliente passa a ter nome e telefone dela e a linha mantém o id e as carteiras. Quem lançou o cadastro antigo não é avisado. O H4 avalie a base e a transparência.
13. **Interface dos direitos (2.9) ainda não existe**; até lá só há API.
14. **CPF sem prova de titularidade (limitação conhecida).** `PATCH /me` mantém o 409 quando o CPF já está vinculado a outra conta (regra de negócio), o que permite, em tese, confirmar por tentativa e erro se um CPF existe na base. Mitigação atual: o 409 tem mensagem genérica idêntica para todo conflito, e as falhas (409) têm limite próprio de **5 por hora por conta e 20 por dia por IP real** (além do limite geral de tentativas de CPF), com 429 genérico. Não há prova de que quem informa o CPF é o titular. Plano: revisão manual dos vínculos suspeitos pelo suporte e, se a base jurídica exigir, verificação de titularidade (ex.: confirmação por canal já cadastrado).
15. **Cofre de CPF sem vínculo com o id da cliente.** A cifra (KMS ou AES-GCM local) não inclui o id da cliente no contexto (EncryptionContext/AAD): uma cifra poderia ser copiada para outra linha e ainda decifrar. Incluir o id exige mudar a porta do cofre e o fluxo de criação do perfil (o id nasce depois da cifra) e manter leitura do formato antigo; adiado.

## 8. Checklist de pendências

### Jurídico (portão H4)

- [ ] Revisar e aprovar a política de privacidade, os termos e os textos de consentimento (hoje rascunho com faixa e `noindex`).
- [ ] Confirmar ou trocar as bases legais propostas da seção 2 (em especial CPF, registros técnicos, dados lançados por revendedora).
- [ ] Definir os papéis (controlador, operador, revendedora) e se a revendedora precisa de termo próprio.
- [ ] Base da transferência internacional (art. 33) e conferência dos termos da AWS; situação do ViaCEP.
- [ ] Prazos: resposta ao titular, guarda de registros de venda, 24 meses de leads, 30 dias de logs (Marco Civil), 7 dias de contas não confirmadas.
- [ ] Idade mínima do cadastro e tratamento de menores.
- [ ] Foro e cláusulas de consumidor dos Termos.
- [ ] Necessidade do CPF obrigatório.
- [ ] Decisões automatizadas (roteamento): exigir ou não canal de revisão.
- [ ] Modelo de comunicação de incidente à ANPD e aos titulares.
- [ ] Relatório de impacto (RIPD): avaliar se é devido.

### Administração

- [ ] Razão social, CNPJ e endereço do controlador.
- [ ] Nomear o encarregado e publicar o canal do titular (e-mail), com quem atende e em quanto tempo.
- [ ] Data de vigência dos textos.
- [ ] Decidir se haverá envio de novidades (e, se sim, ajustar SES e o pedido de produção).
- [ ] Responsável técnico por incidentes e local do registro.

### Engenharia (fora desta tarefa)

- [ ] 2.8: purge de leads (24 meses) e `leads` na exportação; texto da política depende dela.
- [ ] 2.9: usar `consent.ts`; botões de ver/corrigir, exportar, desmarcar novidades e excluir.
- [ ] Redact de `cep` e `name`; FK em `sales.customer_id`; `phone` anulável; coluna da versão do aceite; decisão da 2.12 sobre `residence` em `GET /users`.
