import { QueryClient } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'

import { useSupamonitorEnabledQuery } from './supamonitor-enabled-query'
import { projectKeys } from '@/data/projects/keys'
import { CustomWrapper } from '@/tests/lib/custom-render'
import { addAPIMock } from '@/tests/lib/msw'

it.each([
  ['owner_0123456789abcdef0123456789abcdef', false],
  ['supabase_admin', true],
] as const)('checks Supamonitor only when allowed for %s', async (role, allowed) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(projectKeys.detail('default'), {
    ref: 'default',
    status: 'ACTIVE_HEALTHY',
    studioDatabaseRole: role,
  })
  const query = vi.fn(() => HttpResponse.json([{ libraries: 'supamonitor' }]))
  addAPIMock({ method: 'post', path: '/platform/pg-meta/:ref/query', response: query })
  const { result } = renderHook(() => useSupamonitorEnabledQuery({ projectRef: 'default' }), {
    wrapper: ({ children }) => <CustomWrapper queryClient={client}>{children}</CustomWrapper>,
  })
  expect(result.current.isEnabled).toBe(allowed)
  if (allowed) await waitFor(() => expect(result.current.data).toBe(true))
  expect(query).toHaveBeenCalledTimes(allowed ? 1 : 0)
})
