import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getSelfHostedSigningKeys } from '@/lib/api/self-hosted/signing-keys'
import { Route } from '@/routes/api/v1/projects/$ref/config/auth/signing-keys/index'

vi.mock('@/lib/constants', () => ({ IS_PLATFORM: false, API_URL: 'https://api.example.com' }))
vi.mock('@/lib/api/self-hosted/signing-keys', () => ({ getSelfHostedSigningKeys: vi.fn() }))

const handlers = Route.options.server?.handlers as {
  GET: (ctx: { request: Request }) => Promise<Response>
  ANY: (ctx: { request: Request }) => Promise<Response>
}

const getSigningKeys = () =>
  handlers.GET({
    request: new Request('http://localhost/api/v1/projects/default/config/auth/signing-keys'),
  })

describe('self-hosted signing keys API', () => {
  beforeEach(() => vi.clearAllMocks())
  it('returns verification metadata without caching it', async () => {
    const payload = {
      jwks_url: 'https://api.example.com/auth/v1/.well-known/jwks.json',
      legacy_secret_configured: true,
      keys: [],
    }
    vi.mocked(getSelfHostedSigningKeys).mockResolvedValue(payload)
    const res = await getSigningKeys()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(payload)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })
  it('does not serialize upstream errors or private data into an error response', async () => {
    vi.mocked(getSelfHostedSigningKeys).mockRejectedValue(
      new Error('upstream private-signing-secret')
    )
    const res = await getSigningKeys()
    expect(res.status).toBe(502)
    expect(await res.clone().json()).toEqual({
      message: 'Unable to load public JWT signing keys. Try again.',
    })
    expect(await res.text()).not.toContain('private-signing-secret')
  })
  it('rejects key lifecycle mutations', async () => {
    const res = await handlers.ANY({
      request: new Request('http://localhost/api/v1/projects/default/config/auth/signing-keys', {
        method: 'POST',
      }),
    })
    expect(res.status).toBe(405)
    expect(res.headers.get('Allow')).toBe('GET')
    expect(getSelfHostedSigningKeys).not.toHaveBeenCalled()
  })
})
