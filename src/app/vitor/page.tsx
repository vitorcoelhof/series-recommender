import { RecommenderApp } from '@/components/RecommenderApp'
import { VITOR_SERIES } from '@/data/vitor-series'

export default function VitorPage() {
  return <RecommenderApp profileSlug="vitor" seedList={VITOR_SERIES} />
}
