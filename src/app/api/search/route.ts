import { NextResponse } from 'next/server'
import { searchShows } from '@/lib/justwatch'

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') ?? ''
  if (q.trim().length < 2) return NextResponse.json([])
  const shows = await searchShows(q.slice(0, 100), 8)
  return NextResponse.json(shows)
}
