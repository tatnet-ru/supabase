import { beforeEach, expect, it, vi } from 'vitest'

import { Route } from '@/routes/api/platform/auth/$ref/users/$id/index'

const updateUserById = vi.hoisted(() => vi.fn())
vi.mock('@/lib/api/self-hosted-admin', () => ({
  selfHostedSupabaseAdmin: { auth: { admin: { updateUserById } } },
}))

const handlers = Route.options.server?.handlers as {
  PATCH: (ctx: { request: Request; params: Record<string, string> }) => Promise<Response>
}
const patch = (body: unknown) =>
  handlers.PATCH({
    params: { ref: 'default', id: 'selected' },
    request: new Request('http://localhost/api/platform/auth/default/users/selected', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })

beforeEach(() => {
  updateUserById.mockReset().mockResolvedValue({ data: { user: { id: 'selected' } } })
})

it.each([{ password: 'new password' }, { ban_duration: '24h' }, { ban_duration: 'none' }])(
  'forwards only the requested Auth operation %#',
  async (body) => {
    const response = await patch(body)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: 'selected' })
    expect(updateUserById).toHaveBeenCalledExactlyOnceWith('selected', body)
  }
)

it.each([
  { password: '' },
  { password: 'test', ban_duration: 'none' },
  { password: 'test', role: 'admin' },
  {},
])('rejects invalid updates %#', async (body) => {
  expect((await patch(body)).status).toBe(400)
  expect(updateUserById).not.toHaveBeenCalled()
})

it('returns the Auth policy message in the Studio error format', async () => {
  updateUserById.mockResolvedValueOnce({ error: { message: 'Password is too short' } })
  const response = await patch({ password: 'short' })
  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({ message: 'Password is too short' })
})
