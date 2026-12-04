# Placeholders do site (portão H6)

Tudo que ainda é provisório no `site/`. Os textos ficam em `src/content/placeholders.ts`
(chave = `grupo.campo`); troque lá e atualize este arquivo. Um teste
(`src/app/pages.test.tsx`) falha se uma chave nova do arquivo não estiver listada aqui.

Legenda: **rascunho** = texto curto escrito no tom de `brand.ts` (voice), a revisar;
**lorem** = preenchimento sem sentido, a trocar por conteúdo real.

| Arquivo | Chave | Tipo | O que falta |
|---|---|---|---|
| `src/content/placeholders.ts` | `home.heroTitle` | rascunho | Título final do herói da Home. |
| `src/content/placeholders.ts` | `home.heroText` | rascunho | Texto de apoio do herói, aprovado pelas donas. |
| `src/content/placeholders.ts` | `home.aboutSummary` | rascunho | Resumo real da marca. |
| `src/content/placeholders.ts` | `home.testimonials` | lorem | Depoimentos reais (texto, nome e, se quiserem, cidade) com autorização das clientes. |
| `src/content/placeholders.ts` | `home.resellerPitch` | rascunho | Chamada final para revendedoras. |
| `src/content/placeholders.ts` | `about.lead` | rascunho | Frase de abertura da página Sobre. |
| `src/content/placeholders.ts` | `about.story` | lorem | História real da marca (origem, quem somos). |
| `src/content/placeholders.ts` | `about.values` | rascunho | Valores reais da marca. |
| `src/content/placeholders.ts` | `contact.lead` | rascunho | Texto de abertura de Contato. |
| `src/content/placeholders.ts` | `contact.hours` | lorem | Horário e prazo de resposta do atendimento. |
| `src/content/placeholders.ts` | `reseller.lead` | rascunho | Texto de abertura de Seja revendedora. |
| `src/content/placeholders.ts` | `reseller.benefits` | lorem | Condições reais para revendedoras (comissão, pedido mínimo, suporte). |
| `src/content/placeholders.ts` | `reseller.steps` | rascunho | Passos reais do cadastro e da aprovação. |
| `src/content/placeholders.ts` | `privacy.sections` | rascunho + lorem | **Rascunho jurídico (H4)**: revisão por advogado(a), controlador, canal do titular (LGPD). Enquanto isso, a página mostra a faixa "Rascunho" e sai dos buscadores (`noindex`). |
| `src/content/placeholders.ts` | `terms.sections` | rascunho + lorem | **Rascunho jurídico (H4)**: revisão por advogado(a). Mesma sinalização da política de privacidade. |
| `src/content/placeholders.ts` | `images.hero` | alt provisório | `alt` das fotos reais, quando as donas enviarem as imagens. |
| `src/content/placeholders.ts` | `images.about` | alt provisório | Idem (Home e Sobre). |
| `src/content/placeholders.ts` | `images.reseller` | alt provisório | Idem (Seja revendedora). |
| `src/content/placeholders.ts` | `images.contact` | alt provisório | Idem (Contato; a imagem ainda não é usada em nenhuma página). |

## Imagens

Todas as imagens das páginas são gradientes de `public/brand/placeholders/placeholder-01..04.webp`
(mapeadas em `placeholderImages`, no mesmo arquivo). Faltam fotos reais da marca (sem fotos de
posts do Instagram: H6).

## Configuração e dados provisórios

| Item | Situação | O que falta |
|---|---|---|
| WhatsApp `5500000000000` | Valor de partida das configurações do site no backend (`/public/v1/site-settings`). O botão funciona (abre `https://wa.me/5500000000000`), mas não chega a ninguém. | Cadastrar o WhatsApp real da administradora nas configurações do painel. |
| `NEXT_PUBLIC_ADMIN_SIGNUP_URL` | Sem a variável, o CTA "Quero ser revendedora" aponta para `/seja-revendedora` (página informativa, sem botão de cadastro). | URL do cadastro no painel (ex.: `https://app.<domínio>/cadastro`), definida no ambiente de build do site. |
| Links `/catalogo/<slug>` dos destaques | A rota do catálogo é da tarefa 1.8. | Nada aqui; os links passam a funcionar quando a 1.8 entrar. |
