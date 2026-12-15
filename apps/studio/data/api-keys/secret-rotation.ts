import { queryOptions } from '@tanstack/react-query'

import { fetchGet, fetchPost, handleError } from '@/data/fetchers'
import { API_URL } from '@/lib/constants'

// Self-hosted Studio uses "default". The gateway binds the real project to the host.
const url = API_URL + '/v1/projects/default/secret-key-rotation'
const headers = { 'X-Studio-Rotation': 'confirm' }

type Rotation = { operation_id: string; pending: boolean }

export const rotationOptions = queryOptions({
  queryKey: ['projects', 'default', 'secret-key-rotation'],
  retry: false,
  refetchOnWindowFocus: false,
  queryFn: async () => {
    const result = await fetchGet<Rotation>(url, { headers, cache: 'no-store' })
    if (!result || typeof result !== 'object' || !('operation_id' in result)) {
      return handleError(result)
    }
    return result
  },
})

export async function rotateSecret(operation_id: string) {
  const result = await fetchPost<{ rotated: boolean }>(url, { operation_id }, { headers })
  if (!result || typeof result !== 'object' || !('rotated' in result) || result.rotated !== true)
    handleError(result)
}
