import Groq from 'groq-sdk'

export interface Candidate {
  title: string
  year: number | null
  reason: string
}

export interface CandidateRequest {
  /** Todas as séries já vistas (não podem ser recomendadas) */
  watched: string[]
  /** Séries que servem de base de gosto (todas ou só as selecionadas) */
  basis: string[]
  /** Nomes dos streamings que o usuário assina */
  providerNames: string[]
  /** Títulos já sugeridos/rejeitados nesta sessão */
  exclude: string[]
  count: number
}

const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b'

export function buildPrompt(req: CandidateRequest): string {
  const basisIsAll = req.basis.length === req.watched.length
  const basisSection = basisIsAll
    ? 'Use TODAS as séries acima para entender o gosto do usuário (gêneros, tom, ritmo, temas).'
    : `Baseie as sugestões PRINCIPALMENTE nestas séries escolhidas pelo usuário:\n${req.basis.map((t) => `- ${t}`).join('\n')}`

  const excludeSection = req.exclude.length > 0
    ? `\nTambém NÃO sugira nenhuma destas (já foram sugeridas antes):\n${req.exclude.join('; ')}\n`
    : ''

  return `Você é um curador de séries de TV que conhece bem o catálogo dos streamings no Brasil.

Séries que o usuário JÁ ASSISTIU (nunca recomende nenhuma delas, nem spin-offs com o mesmo nome):
${req.watched.join('; ')}

${basisSection}

O usuário assina: ${req.providerNames.join(', ')}.
Dê preferência forte a séries que estejam no catálogo desses streamings no Brasil.
${excludeSection}
Recomende ${req.count} SÉRIES (não filmes, não minisséries documentais de 1 episódio) que ele ainda não viu.
Misture séries aclamadas e algumas menos óbvias. Use o título ORIGINAL (como no IMDb) e o ano de estreia.
O campo "reason" deve ter 1 frase curta em português do Brasil, citando qual(is) série(s) da base justificam a sugestão.

Responda APENAS com JSON válido neste formato:
{"series":[{"title":"Título original","year":2020,"reason":"..."}]}`
}

export function parseCandidates(text: string): Candidate[] {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('No JSON found in LLM response')
  const data = JSON.parse(text.slice(start, end + 1))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const list: any[] = Array.isArray(data?.series) ? data.series : []
  return list
    .filter((c) => typeof c?.title === 'string' && c.title.trim())
    .map((c) => ({
      title: c.title.trim(),
      year: Number.isFinite(Number(c.year)) ? Number(c.year) : null,
      reason: typeof c.reason === 'string' ? c.reason.trim() : '',
    }))
}

export async function getCandidates(req: CandidateRequest): Promise<Candidate[]> {
  if (!process.env.GROQ_API_KEY) throw new Error('GROQ_API_KEY não configurada')
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [{ role: 'user', content: buildPrompt(req) }],
    temperature: 0.8,
    response_format: { type: 'json_object' },
    // gpt-oss é um modelo de raciocínio: "low" deixa a resposta bem mais rápida
    ...(MODEL.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
  })
  const text = completion.choices[0]?.message?.content
  if (!text) throw new Error('Resposta vazia da IA')
  return parseCandidates(text)
}
