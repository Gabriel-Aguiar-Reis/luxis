# Header mobile: menu `⋯` com drawer — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No mobile (`< md`), tirar central de notificações, dúvidas, toggle de indicadores e ações secundárias do header e colocá-los num drawer aberto por um botão `⋯`.

**Architecture:** `PageShell` passa a envolver tudo num `HeaderMenuProvider` (estado do drawer + elemento-slot). `HeaderMenu` (botão `⋯` + `Drawer`) vive no header; telas e `KpiStrip` registram itens com `HeaderMenuItem`, que usa portal para o slot dentro do drawer (mesmo molde de `HeaderActions`). Esconder/mostrar é por classes responsivas do Tailwind (sem JS de viewport), então não há mismatch de hidratação.

**Tech Stack:** Next.js (app router), React, next-intl (`src/messages/pt.json` e `en.json`), Tailwind, `components/ui/drawer.tsx` (vaul), `components/ui/switch.tsx`, vitest + Testing Library (`pnpm/npm test` em `frontend/`), biome (`npm run lint`).

**Spec:** `docs/superpowers/specs/2026-12-04-header-mobile-drawer-design.md`

## Global Constraints

- Desktop (`>= md`) fica idêntico ao atual.
- Textos novos nos dois idiomas (`pt.json` e `en.json`), namespace novo `HeaderMenu`.
- Reaproveitar `Drawer`, `Switch`, `NotificationsPanel`, `BusinessRulesHelp`; persistência dos KPIs continua em `luxis:kpis:collapsed:<id>`.
- Ação principal da tela (criar/registrar) continua no header; só Categorias (Modelos) migra para o drawer.
- Alvos de toque do drawer com `min-h-11`.
- Não fazer commit sem o usuário pedir (regra do ambiente); os passos de verificação substituem os de commit.

## Review Focus

- Drawer fechado: itens registrados por telas não aparecem em lugar nenhum (nem no header). Teste na Task 1.
- Item que abre dialog (Categorias, Dúvidas): o dialog abre depois do drawer fechar e o foco/cliques não ficam presos. Teste na Task 1 (ação roda só após fechar) + verificação no navegador na Task 5.
- Toggle de indicadores no drawer não fecha o drawer e reflete o estado salvo. Teste na Task 3.
- Tela sem `helpTopic` (ex.: Home, Ajuda): drawer sem a linha de Dúvidas. Teste na Task 1.
- Tour de onboarding no mobile: o passo "notifications" não aponta para um elemento escondido. Teste na Task 5.

---

## File Structure

- Create `src/components/layout/header-menu.tsx` — provider, botão `⋯`, drawer, `HeaderMenuItem`.
- Create `src/components/layout/header-menu.test.tsx`.
- Modify `src/components/layout/page-shell.tsx` — provider + `HeaderMenu`; esconder sino/ajuda no mobile.
- Modify `src/components/business-rules/business-rules-help.tsx` — extrair o diálogo controlado.
- Modify `src/components/notifications/notification-center.tsx` — `NotificationsPanel` ganha `onNavigate`.
- Modify `src/components/kpi/kpi-strip.tsx` e `kpi-strip.test.tsx` — item de menu no mobile.
- Modify `src/components/models/models-page.tsx` — Categorias como item de menu no mobile.
- Modify `src/components/onboarding/tour-steps.ts` (+ teste) — ignorar alvos escondidos.
- Modify `src/messages/pt.json`, `src/messages/en.json`.

---

### Task 1: `header-menu.tsx` (provider, botão, drawer, itens)

**Files:**
- Create: `src/components/layout/header-menu.tsx`
- Test: `src/components/layout/header-menu.test.tsx`
- Modify: `src/messages/pt.json`, `src/messages/en.json` (namespace `HeaderMenu`: `open` "Mais opções" / "More options", `title` "Menu" / "Menu", `notifications` "Central de notificações" / "Notification center", `help` "Dúvidas" / "Questions")

**Interfaces:**
- Produces:
  - `HeaderMenuProvider({ children }: { children: ReactNode }): JSX.Element`
  - `HeaderMenu({ area, helpTopic }: { area: PageArea; helpTopic?: BusinessRulesTopic }): JSX.Element` — renderiza `md:hidden`.
  - `HeaderMenuItem(props: { icon: LucideIcon; label: string; onSelect?: () => void; closeOnSelect?: boolean /* default true */; trailing?: ReactNode }): JSX.Element | null` — retorna `null` se o drawer está fechado (sem slot); senão `createPortal` de uma linha-botão para o slot.
  - `useHeaderMenu(): { close: () => void }`
- Consumes: `useNotificationCenter(area)` e `NotificationsPanel` de `notification-center.tsx` (Task 2 adiciona `onNavigate`), `BusinessRulesDialog` (Task 2). Para esta task, mockar os dois no teste.

- [ ] **Step 1: Escrever os testes** em `header-menu.test.tsx` (mocks: `next-intl` com `useTranslations: () => (k) => k`; `NotificationsPanel`, `useNotificationCenter` → `{ unread: [] }`, `BusinessRulesDialog` renderizando `<div data-testid="rules" />` quando `open`). Testes:
  - `não renderiza itens registrados com o drawer fechado`: `HeaderMenuItem label="Categorias"` fora do drawer → `queryByText('Categorias')` é null.
  - `abre o drawer pelo botão e mostra os itens registrados`: clicar em `getByRole('button', { name: 'open' })` → `getByText('Categorias')` presente.
  - `onSelect roda só depois do drawer fechar e fecha o drawer`: clicar no item; `onSelect` ainda não foi chamado no mesmo tick; após disparar o fim da animação de fechamento (ver Step 3) foi chamado 1 vez e o texto some.
  - `closeOnSelect=false mantém o drawer aberto` (item com `trailing`).
  - `sem helpTopic não mostra a linha de Dúvidas`; com `helpTopic="models"` mostra `help`.
  - `ponto de aviso no botão quando unread.length > 0` (`useNotificationCenter` mockado com 2 não lidas): o botão ganha um `[data-unread-dot]`.
  Se o jsdom exigir, mockar `window.matchMedia` em `beforeEach`.

- [ ] **Step 2: Rodar e ver falhar:** `npx vitest run src/components/layout/header-menu.test.tsx` → FAIL (módulo inexistente).

- [ ] **Step 3: Implementar `header-menu.tsx`** conforme as interfaces. Detalhes que o teste não determina:
  - Estado `open` e `slot` (via `useState<HTMLElement | null>` + ref callback no container dentro de `DrawerContent`) ficam no provider; `HeaderMenuItem` lê o slot de um context.
  - `closeOnSelect` (padrão): guarda `onSelect` numa ref `pendingAction`, fecha o drawer, e executa a ação no `onAnimationEnd(open)` do `Drawer` quando `open === false` (limpa a ref depois). Isso evita briga de foco/`pointer-events` com dialogs abertos pela ação.
  - O drawer tem duas visões, `'menu' | 'notifications'`: a linha "Central de notificações" (badge com contagem de não lidas) troca para a visão com `<NotificationsPanel area={area} onNavigate={close} />` e botão de voltar (`Common.back`); fechar o drawer volta para `'menu'`.
  - Linha de Dúvidas (só com `helpTopic`): fecha o drawer e, na ação pendente, abre `BusinessRulesDialog` (estado `helpOpen` dentro de `HeaderMenu`).
  - Ordem no drawer: central, [slot das telas], Dúvidas. Linhas: botão ghost `min-h-11 w-full justify-start gap-3`.
  - Botão `⋯` (`MoreHorizontal` do lucide, `aria-label` = `HeaderMenu.open`, `className="md:hidden"`, ponto `[data-unread-dot]` quando há não lidas).

- [ ] **Step 4: Rodar e ver passar:** mesmo comando → PASS.

---

### Task 2: Ligar no `PageShell` e esconder o que migrou

**Files:**
- Modify: `src/components/layout/page-shell.tsx`, `src/components/business-rules/business-rules-help.tsx`, `src/components/notifications/notification-center.tsx`
- Test: estender `src/components/business-rules` (se existir teste) ou cobrir via `header-menu.test.tsx`

**Interfaces:**
- Produces:
  - `BusinessRulesDialog({ topic, open, onOpenChange }: { topic: BusinessRulesTopic; open: boolean; onOpenChange: (open: boolean) => void }): JSX.Element` — o `DialogContent` hoje dentro de `BusinessRulesHelp`, extraído sem mudar o conteúdo; `BusinessRulesHelp` passa a usá-lo (comportamento idêntico).
  - `BusinessRulesHelp` aceita `className?: string` (aplicado ao botão de ícone).
  - `NotificationsPanel({ area, onNavigate }: { area: AttentionArea; onNavigate?: () => void })` — `onNavigate` é chamado no `onOpen` das notificações.
- Consumes: Task 1.

- [ ] **Step 1: Teste** em `header-menu.test.tsx` (sem mocks de `BusinessRulesDialog` neste caso, ou novo arquivo): clicar em Dúvidas fecha o drawer e abre o diálogo com o título do tópico. Rodar → FAIL.
- [ ] **Step 2: Extrair `BusinessRulesDialog`** e ajustar `BusinessRulesHelp` para usá-lo; adicionar `className`.
- [ ] **Step 3: Adicionar `onNavigate`** em `NotificationsPanel`.
- [ ] **Step 4: Em `PageShell`:** envolver o retorno em `<HeaderMenuProvider>` (por dentro de `HeaderSlotContext.Provider`); incluir `<HeaderMenu area={area} helpTopic={helpTopic} />` no grupo de ícones; `BusinessRulesHelp` recebe `className="hidden md:inline-flex"`; envolver `NotificationBell` em `<div className="hidden md:block">`. O `ThemeButton` já é `hidden sm:inline-flex`, não mexer.
- [ ] **Step 5: Rodar** `npx vitest run src/components` → PASS; `npm run lint` e `npx tsc --noEmit` sem erros novos.

---

### Task 3: Toggle de indicadores como item do drawer

**Files:**
- Modify: `src/components/kpi/kpi-strip.tsx`
- Test: `src/components/kpi/kpi-strip.test.tsx`

**Interfaces:**
- Consumes: `HeaderMenuItem` (Task 1). No teste, mockar `@/components/layout/header-menu` junto com `page-shell`: `HeaderMenuItem: ({ label, onSelect, trailing }) => <button onClick={onSelect}>{label}{trailing}</button>`.

- [ ] **Step 1: Teste novo** `oferece o toggle também como item do menu e não fecha o drawer`: o mock renderiza o item; clicar nele recolhe (`localStorage` `luxis:kpis:collapsed:test` = `'1'`) e o rótulo vira `showStrip`. Conferir também que `HeaderMenuItem` recebeu `closeOnSelect={false}` (o mock expõe a prop em `data-close`). Rodar → FAIL.
- [ ] **Step 2: Implementar** em `KpiStrip`: o botão atual do `HeaderActions` ganha `hidden md:inline-flex`; adicionar `<HeaderMenuItem icon={ChartColumnBig} label={label} closeOnSelect={false} onSelect={() => setCollapsed(!collapsed)} trailing={<Switch checked={!collapsed} aria-hidden tabIndex={-1} />} />`.
- [ ] **Step 3: Rodar** `npx vitest run src/components/kpi` → PASS (os testes antigos continuam passando; o botão do header continua existindo no DOM do teste).

---

### Task 4: Categorias no drawer (Modelos)

**Files:**
- Modify: `src/components/models/models-page.tsx`

**Interfaces:**
- Consumes: `HeaderMenuItem` (Task 1).

- [ ] **Step 1: Implementar:** no `HeaderActions`, o botão Categorias ganha `hidden md:inline-flex` (o Registrar lote fica como está, com `sm:inline` no texto). Fora do `HeaderActions`, adicionar `<HeaderMenuItem icon={Tags} label={t('categories')} onSelect={() => setIsCategoriesOpen(true)} />`.
- [ ] **Step 2: Verificar:** `npx tsc --noEmit` e `npm run lint` sem erros; existe teste de `ModelsPage`? Se sim, rodar `npx vitest run src/components/models`.

---

### Task 5: Onboarding no mobile, textos e verificação visual

**Files:**
- Modify: `src/components/onboarding/tour-steps.ts` (função `tourTarget`, ~linha 63) e seu teste (`tour-steps.test.ts`)
- Modify: `src/messages/pt.json`, `en.json` (se faltar alguma chave)

- [ ] **Step 1: Teste:** com dois elementos para o mesmo `data-tour`, o primeiro com `display:none`, o alvo resolvido é o visível. Rodar → FAIL.
- [ ] **Step 2: Implementar:** a resolução do alvo ignora elementos sem caixa de layout (`getClientRects().length === 0`). No mobile, o passo "notifications" cai no `⋯` colocando `data-tour="notifications"` também no botão `⋯` (o sino escondido é ignorado).
- [ ] **Step 3: Rodar suíte completa:** `npm test` → PASS; `npm run lint`; `npx tsc --noEmit`.
- [ ] **Step 4: Verificar no navegador** (skill `run`, `npm run dev:mock`, viewport ~390×844) nas telas Modelos, Vendas e Home:
  - header com `☰ | título | 🔍 | ação | ⋯`, sem truncar o título;
  - drawer lista Central, Ocultar indicadores (switch), Categorias (só em Modelos) e Dúvidas;
  - Categorias e Dúvidas abrem seus diálogos sem travar cliques depois;
  - toggle de indicadores recolhe/expande sem fechar o drawer;
  - viewport desktop (≥768px) idêntico ao anterior.
  Relatar qualquer divergência em vez de afirmar sucesso.
