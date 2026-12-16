import { NextResponse } from 'next/server'
import { searchShows } from '@/lib/justwatch'
import { allow, clientIp } from '@/lib/rateLimit'

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') ?? ''
  if (q.trim().length < 2) return NextResponse.json([])
  if (!(await allow('search', await clientIp(), 120, 60))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }
  try {
    const shows = await searchShows(q.slice(0, 100), 8)
    return NextResponse.json(shows)
  } catch (e) {
    console.error('[api/search]', e)
    return NextResponse.json({ error: 'upstream_unavailable' }, { status: 502 })
  }
}
