import { queryOptions } from '@tanstack/react-query'

import { get, handleError, post } from '@/data/fetchers'

// Self-hosted Studio uses "default". The gateway binds the real project to the host.
const url = '/v1/projects/default/secret-key-rotation'
const headers = { 'X-Studio-Rotation': 'confirm' }

export const rotationOptions = queryOptions({
  queryKey: ['projects', 'default', 'secret-key-rotation'],
  retry: false,
  refetchOnWindowFocus: false,
  queryFn: async () => {
    const { data, error } = await get(url, { headers, cache: 'no-store' })
    if (error || !data?.operation_id) return handleError(error)
    return data
  },
})

export async function rotateSecret(operation_id: string) {
  const { data, error } = await post(url, { headers, body: { operation_id } })
  if (error || data?.rotated !== true) handleError(error)
}
