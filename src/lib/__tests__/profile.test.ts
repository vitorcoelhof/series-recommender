import { sanitizeProfile } from '../types'

describe('sanitizeProfile', () => {
  it('limpa lixo e mantém campos válidos', () => {
    const p = sanitizeProfile({
      providers: ['netflix', 1],
      watched: [{ id: 'ts1', title: 'A', poster: 'https://evil.com/x.png', seasonsSeen: 2 }, { nope: true }],
      mode: 'hack',
    })!
    expect(p.providers).toEqual(['netflix'])
    expect(p.watched).toEqual([{ id: 'ts1', title: 'A', originalTitle: 'A', year: null, poster: '', seasonsSeen: 2 }])
    expect(p.mode).toBe('all')
  })
  it('rejeita não-objetos', () => {
    expect(sanitizeProfile(null)).toBeNull()
    expect(sanitizeProfile('x')).toBeNull()
  })
})
