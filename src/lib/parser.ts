/** Aceita listas numeradas ("1. X", "1→X", "1) X"), com marcadores ("- X", "• X") ou texto puro, uma por linha. */
export function parseSeriesList(input: string): string[] {
  return input
    .split('\n')
    .map((line) => line.replace(/^\s*(\d+\s*[→.)\-:]|[-•*])\s*/, '').trim())
    .filter((line) => line.length > 0)
}
