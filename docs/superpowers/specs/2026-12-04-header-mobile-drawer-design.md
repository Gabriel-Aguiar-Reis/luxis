# Header mobile: menu `⋯` com drawer (design curto)

## Intenção
No mobile o cabeçalho (`PageShell`) fica espremido: menu, título, busca, dúvidas, central, ocultar indicadores e as ações da tela (em Modelos: Categorias e Registrar lote) disputam 56 px de altura. Queremos um header limpo, com utilidades e ações secundárias num drawer.

## Objetivos
- Mobile (`< md`): header = `☰ | título | 🔍 | ação principal | ⋯`.
- O botão `⋯` abre um drawer (de baixo) com: Central de notificações, Ocultar/Mostrar indicadores (switch), Dúvidas (regras de negócio) e as ações secundárias da tela (Categorias em Modelos).
- `⋯` mostra um ponto de aviso quando houver notificação não lida.
- Vale para todas as telas que usam `PageShell`.

## Não-objetivos
- Desktop (`>= md`) não muda.
- Sem mudar a lógica de notificações, KPIs ou regras de negócio, só onde são apresentadas.

## Abordagens
1. **Drawer único alimentado por slot (escolhida):** `PageShell` ganha um segundo slot, "itens do menu", via portal, no mesmo molde do `HeaderActions`. As telas e o `KpiStrip` registram seus itens (`HeaderMenuItem`); o shell renderiza os fixos (central, dúvidas). Consistente com o padrão atual e funciona em todas as telas.
2. Cada tela monta o próprio drawer: duplica código, comportamento diverge entre telas.
3. Só reorganizar/encolher ícones: não resolve em Modelos, que tem 3 botões com texto.

## Decisões
- Reaproveitar `components/ui/drawer.tsx` e `switch.tsx`, `NotificationsPanel` (central dentro do drawer) e `BusinessRulesHelp`.
- No mobile, `NotificationBell`, `BusinessRulesHelp` (ícone) e o toggle de KPIs saem do header (`md:hidden` / `hidden md:inline-flex`); no desktop ficam como hoje.
- `KpiStrip`: o toggle vira item do menu no mobile (mesma persistência em `localStorage`).
- `ModelsPage`: Categorias vira item do menu no mobile; Registrar lote continua como ação principal no header (só ícone).
- Demais telas: ação principal (criar) segue no header; nada mais é movido além dos itens comuns.

## A critério do implementador
Nome dos componentes, ícone/rótulo exatos, animação, textos i18n (pt-BR/en), ajuste do `data-tour-id` do onboarding para elementos que passam a ficar no drawer no mobile. Cobrir com teste de componente o `KpiStrip`/drawer e verificar no navegador em viewport mobile.
