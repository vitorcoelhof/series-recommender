/* eslint-disable @next/next/no-img-element */

interface Props {
  src: string
  title: string
  className?: string
  /** true quando o título já aparece em texto ao lado (evita o leitor de tela repetir) */
  decorative?: boolean
}

/** Poster com fallback de iniciais quando o JustWatch não tem imagem. */
export function Poster({ src, title, className = '', decorative = false }: Props) {
  if (!src) {
    const initials = title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('')
    return (
      <div
        aria-hidden={decorative || undefined}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : title}
        className={`flex items-center justify-center bg-zinc-800 font-semibold text-text-muted ${className}`}
      >
        {initials}
      </div>
    )
  }
  return <img src={src} alt={decorative ? '' : `Pôster de ${title}`} loading="lazy" className={`bg-zinc-800 object-cover ${className}`} />
}
