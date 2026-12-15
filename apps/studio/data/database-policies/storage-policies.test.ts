import { afterEach, expect, it, vi } from 'vitest'

import { executeSql } from '../sql/execute-sql-mutation'
import { getDatabasePolicies } from './database-policies-query'
import { storagePoliciesURL } from '@/lib/studio-boot'

vi.mock('../sql/execute-sql-mutation', () => ({ executeSql: vi.fn(async () => ({ result: [] })) }))
vi.mock('@/hooks/misc/useSelectedProject', () => ({ useSelectedProjectQuery: vi.fn() }))
const host = '0123456789abcdef0123456789abcdef.supa.tatnet.cloud'
const params = { projectRef: 'default', schemas: ['storage'] }
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})
it('uses the shell preload for managed Storage and reads again after a mutation', async () => {
  vi.stubGlobal('window', { location: { hostname: host } })
  const fetch = vi.fn(async () => Response.json([{ schema: 'storage' }, { schema: 'public' }]))
  vi.stubGlobal('fetch', fetch)
  const signal = new AbortController().signal
  expect(await getDatabasePolicies(params, signal)).toEqual([{ schema: 'storage' }])
  expect(fetch).toHaveBeenCalledWith(storagePoliciesURL, { signal, credentials: 'include' })
  await getDatabasePolicies(params)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(executeSql).not.toHaveBeenCalled()
})
it('keeps SQL for other schemas, explicit headers, other projects and local Studio', async () => {
  vi.stubGlobal('window', { location: { hostname: host } })
  await getDatabasePolicies({ ...params, schemas: ['storage', 'public'] })
  await getDatabasePolicies(params, undefined, { 'x-test': '1' })
  await getDatabasePolicies({ ...params, projectRef: 'another' })
  vi.stubGlobal('window', { location: { hostname: 'localhost' } })
  await getDatabasePolicies(params)
  expect(executeSql).toHaveBeenCalledTimes(4)
})
