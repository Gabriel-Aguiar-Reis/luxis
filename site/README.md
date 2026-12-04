# site

Site institucional e catálogo público (Next 16, React 19, Tailwind 4, `next-intl` só `pt-BR`).

## Rodar no host

```bash
npm install                      # na raiz do monorepo
cp site/.env.example site/.env.local
npm --prefix site run dev        # http://localhost:3002
```

O site não está no `docker-compose.yml`; rode no host como acima. O backend de dev
(`http://localhost:3000`) precisa estar de pé para as chamadas de `/api/backend/*`.

## Proxy same-origin

`/api/backend/public/v1/*` repassa para `BACKEND_URL` (padrão `http://localhost:3000`).
Qualquer outro caminho devolve 404: o site nunca expõe o painel. Cookies do admin não são usados.

## Cliente da API

<!-- generate:api fica para a tarefa 1.5, quando o backend tiver a tag `public` no OpenAPI. -->

O script `generate:api` ainda não existe: a tarefa 1.5 cria a tag `public` no backend.
`site/src/api` é ignorado pelo Biome.

## Scripts

`dev` (`:3002`), `build`, `start`, `test` (Vitest), `check`/`format`/`lint` (Biome).
