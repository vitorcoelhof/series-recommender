/* eslint-disable @next/next/no-img-element */

interface Props {
  src: string
  title: string
  className?: string
}

/** Poster com fallback de iniciais quando o JustWatch não tem imagem. */
export function Poster({ src, title, className = '' }: Props) {
  if (!src) {
    const initials = title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('')
    return (
      <div className={`flex items-center justify-center bg-zinc-800 text-zinc-500 font-semibold ${className}`}>
        {initials}
      </div>
    )
  }
  return <img src={src} alt={title} loading="lazy" className={`object-cover bg-zinc-800 ${className}`} />
}
