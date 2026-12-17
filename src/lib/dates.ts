/** Utilitários de data para strings ISO "YYYY-MM-DD", no fuso local do navegador. */

function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "18 dez" (ou "18 dez 2027" quando não é do ano corrente). */
export function formatDay(iso: string, now = new Date()): string {
  const date = parse(iso)
  const withYear = date.getFullYear() !== now.getFullYear()
  return date
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', ...(withYear ? { year: 'numeric' } : {}) })
    .replace(/\./g, '')
    .replace(/ de /g, ' ')
}

export function daysUntil(iso: string, now = new Date()): number {
  const target = parse(iso).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((target - today) / 86_400_000)
}

/** "hoje", "amanhã", "em 5 dias". */
export function relativeDays(iso: string, now = new Date()): string {
  const n = daysUntil(iso, now)
  return n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`
}
