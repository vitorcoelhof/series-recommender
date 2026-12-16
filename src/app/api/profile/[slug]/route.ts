import { timingSafeEqual } from 'crypto'
import { NextResponse } from 'next/server'
import { kvConfigured, kvGet, kvSet } from '@/lib/kv'
import { sanitizeProfile, type Profile } from '@/lib/types'

/** Perfis que têm lista salva na nuvem. */
const CLOUD_PROFILES = new Set(['vitor'])

const key = (slug: string) => `profile:${slug}`

function pinOk(pin: unknown): boolean {
  const expected = process.env.EDIT_PIN
  if (!expected || typeof pin !== 'string') return false
  const a = Buffer.from(pin)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function guard(slug: string) {
  if (!CLOUD_PROFILES.has(slug)) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!kvConfigured) return NextResponse.json({ configured: false, profile: null })
  return null
}

export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const blocked = await guard(slug)
  if (blocked) return blocked
  const profile = sanitizeProfile(await kvGet<Profile>(key(slug)))
  return NextResponse.json(
    { configured: true, editable: !!process.env.EDIT_PIN, profile },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}

/** Verifica o PIN sem salvar nada. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const blocked = await guard(slug)
  if (blocked) return blocked
  const body = await req.json().catch(() => ({}))
  if (!pinOk(body?.pin)) {
    await sleep(800)
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  return NextResponse.json({ ok: true })
}

export async function PUT(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params
  const blocked = await guard(slug)
  if (blocked) return blocked
  if (Number(req.headers.get('content-length') ?? 0) > 500_000) {
    return NextResponse.json({ error: 'too_large' }, { status: 413 })
  }
  const body = await req.json().catch(() => null)
  if (!pinOk(body?.pin)) {
    await sleep(800)
    return NextResponse.json({ error: 'bad_pin' }, { status: 401 })
  }
  const profile = sanitizeProfile(body?.profile)
  if (!profile) return NextResponse.json({ error: 'bad_profile' }, { status: 400 })
  profile.updatedAt = Date.now()
  await kvSet(key(slug), profile)
  return NextResponse.json({ ok: true, updatedAt: profile.updatedAt })
}
