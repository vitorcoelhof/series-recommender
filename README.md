# Series Recommender

Descubra a próxima série pra maratonar — **só entre as que estão nos streamings que você assina**.

## Como funciona

1. **Seus streamings** — marque o que você tem (Netflix, Prime Video, HBO Max, Disney+, Apple TV, Paramount+, Globoplay, Crunchyroll, Pluto TV).
2. **Séries que você já viu** — busque com autocomplete (título em português ou original) ou cole uma lista inteira de uma vez.
3. **Base da recomendação** — use **todas** as séries que já viu, ou **só algumas** que estão no clima do momento.
4. **Recomendar** — a IA sugere candidatas, o app confere no JustWatch onde cada uma está no Brasil e mostra apenas as disponíveis nos seus streamings.

Nos resultados dá pra marcar **"Já assisti"** (vai pra sua lista) ou **"Não curti"** (não volta mais), e pedir **mais sugestões** sem repetir.

**🔔 Novidades na sua lista** — ao abrir o app, ele confere no JustWatch as séries da sua lista e avisa
quando sai temporada nova ("Temporada 3 disponível") ou quando tem estreia marcada ("Temporada 2 estreia 18/dez — em 2 dias").
O "Ok" dispensa o aviso; quando a estreia anunciada chega, ele avisa de novo que está disponível.

**Onde fica salvo**
- `/` — no navegador de cada visitante (localStorage), sem login.
- `/vitor` — na nuvem (Upstash Redis), igual em qualquer aparelho. Qualquer um vê; **editar exige o PIN** (`EDIT_PIN`).
  Sem PIN, as mudanças ficam só no navegador com um aviso "mudanças não salvas na nuvem" até você digitar o PIN.

## Arquitetura

```
Navegador (localStorage: streamings, séries vistas, base, descartadas)
   │
   ├─ GET /api/search?q=      → JustWatch (autocomplete)
   ├─ importListAction(texto) → JustWatch (resolve cada linha)
   └─ recommendAction(...)
         1. Groq (gpt-oss-120b) gera ~15 candidatas (título original + ano + motivo)
         2. JustWatch resolve cada uma (título BR, poster, IMDb, gêneros, onde assistir)
         3. Filtra: precisa estar nos seus streamings e não pode ser algo já visto
         4. Se sobrarem poucas, faz uma 2ª rodada excluindo as já tentadas
   checkSeasonsAction(ids)   → JustWatch (temporadas lançadas + estreias futuras, em lote)
   /api/profile/vitor        → GET lista | POST valida PIN | PUT salva (com PIN)
```

- `src/lib/justwatch.ts` — busca + matching de título (similaridade por bigramas, desempate por ano)
- `src/lib/providers.ts` — streamings e mapeamento dos pacotes do JustWatch
- `src/lib/llm.ts` — prompt e parsing do Groq
- `src/lib/recommender.ts` — pipeline de recomendação
- `src/components/` — UI (RecommenderApp, ProviderPicker, WatchedShows, BasisPicker, ResultCard)

## Stack

Next.js 16 (App Router + Server Actions) · Tailwind CSS 4 · Groq · JustWatch GraphQL (sem chave)

## Setup local

```bash
npm install
cp .env.example .env.local   # preencha GROQ_API_KEY (https://console.groq.com/)
npm run dev
```

## Deploy (Vercel)

Push na `main` = deploy de produção (integração GitHub da Vercel).

Variáveis de ambiente (**Settings → Environment Variables**):

| Variável | Pra quê |
|---|---|
| `GROQ_API_KEY` | IA das recomendações |
| `GROQ_MODEL` | opcional (default `openai/gpt-oss-120b`) |
| `EDIT_PIN` | PIN pra editar a lista da `/vitor` (use algo longo) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | criadas automaticamente ao conectar um banco **Upstash Redis** em **Storage** |

Sem o Redis, a `/vitor` funciona salvando só no navegador. A `OMDB_API_KEY` não é mais usada.
Em dev sem Redis, os dados vão pra `.data/kv.json`.

## Testes

```bash
npm test
```
