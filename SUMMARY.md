# Series Recommender — SUMMARY

Contexto para retomar o projeto em sessões futuras.

## Stack
- Next.js 16 (App Router + Server Actions), Tailwind 4
- Groq (`GROQ_API_KEY`, modelo em `GROQ_MODEL`, default `openai/gpt-oss-120b`) — só gera candidatas
- JustWatch GraphQL (sem chave, país BR, idioma pt-BR) — busca, metadados, poster, IMDb e disponibilidade
- Deploy: Vercel — https://series-recommender.vercel.app

## Fluxo (v2, redesign dez/2026)
Página única (`/` e `/vitor`) com 3 seções + CTA fixo:
1. Streamings (checkbox com logo) → `sr:providers`
2. Séries vistas: autocomplete (`/api/search`) ou colar lista (`importListAction`) → `sr:watched`
3. Base: todas ou só algumas → `sr:mode`, `sr:basis`
Resultados: cards com "Já assisti" (move pra lista) e "Não curti" (`sr:dismissed`), botão "Gerar mais" (exclui as já mostradas).

Estado: `src/lib/profileStore.ts` (store externo + `useSyncExternalStore`, hook `useProfile`).
- `/` → localStorage (`sr:profile`).
- `/vitor` → nuvem: Upstash Redis chave `profile:vitor` via `/api/profile/[slug]` (GET público, POST verifica PIN, PUT salva com `EDIT_PIN`).
  Cache em `sr:profile:vitor`, PIN em `sr:pin:vitor`, pendências em `sr:dirty:vitor`. Nuvem vazia → sobe cache local ou importa `vitor-series.ts`.
  Recarrega da nuvem ao voltar pra aba (se não houver pendência). Sem Redis em dev → `.data/kv.json`.

## Alertas de temporada (`src/lib/seasons.ts`)
- `fetchSeasonInfo(ids)`: GraphQL com alias (lotes de 25), cache 6h. Temporada com data futura e ano >= atual = estreia; ano antigo = só chegando em outro streaming (ignora).
- Cada `WatchedShow` guarda `seasonsSeen` (baseline = temporadas lançadas na 1ª checagem) e `snoozedUntil` (estreia dispensada).
- Alertas: `soon` (estreia anunciada > seasonsSeen) e `new` (lançadas > seasonsSeen). Baseline só é persistida se o perfil é editável.

## Pipeline (`src/lib/recommender.ts`)
LLM → 15 candidatas → `resolveShow` no JustWatch (matching estrito por similaridade) → `filterCandidates`
(precisa ter oferta FLATRATE/FREE/ADS em algum streaming marcado; não pode estar visto/excluído) → até 8 itens; 2ª rodada se faltar.

## Removido na v2
OMDb, `title-map.ts` (de-para PT→EN — o JustWatch já resolve título BR/original), filmes nas recomendações.
