/**
 * Streamings disponíveis no Brasil. `packages` são os shortNames do JustWatch
 * que contam como "tenho esse streaming" (ex.: Netflix com anúncios = Netflix).
 */
export interface Provider {
  id: string
  name: string
  packages: string[]
  icon: string
}

const icon = (path: string) => {
  const [id, slug] = path.split('/')
  return `https://images.justwatch.com/icon/${id}/s100/${slug}.webp`
}

export const PROVIDERS: Provider[] = [
  { id: 'netflix', name: 'Netflix', packages: ['nfx', 'nfa'], icon: icon('207360008/netflix') },
  { id: 'prime', name: 'Prime Video', packages: ['prv'], icon: icon('322992749/amazonprimevideo') },
  { id: 'max', name: 'HBO Max', packages: ['mxx', 'aho'], icon: icon('332884837/max') },
  { id: 'disney', name: 'Disney+', packages: ['dnp'], icon: icon('313118777/disneyplus') },
  { id: 'apple', name: 'Apple TV', packages: ['atp'], icon: icon('357333613/appletvplus') },
  { id: 'paramount', name: 'Paramount+', packages: ['pmp', 'ppp', 'ppa'], icon: icon('242706661/paramountplus') },
  { id: 'globoplay', name: 'Globoplay', packages: ['gop'], icon: icon('270278212/globoplay') },
  { id: 'crunchyroll', name: 'Crunchyroll', packages: ['cru'], icon: icon('324213205/crunchyroll') },
  { id: 'pluto', name: 'Pluto TV (grátis)', packages: ['ptv'], icon: icon('312204955/plutotv') },
]

const PACKAGE_TO_PROVIDER = new Map<string, string>(
  PROVIDERS.flatMap((p) => p.packages.map((pkg) => [pkg, p.id] as const))
)

export function providerById(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id)
}

/** Converte shortNames de pacotes do JustWatch em ids de provider conhecidos (sem duplicar). */
export function packagesToProviders(packages: string[]): string[] {
  const out = new Set<string>()
  for (const pkg of packages) {
    const id = PACKAGE_TO_PROVIDER.get(pkg)
    if (id) out.add(id)
  }
  return [...out]
}
