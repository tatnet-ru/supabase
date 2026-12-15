/**
 * Studio API paths include temporary replication response compatibility for rollout.
 * Import resource schemas directly from 'api-types'.
 */
export type * from 'api-types'

import type { ReplicationCompatiblePaths } from './replication/api-types'

type RotationResponse<T> = {
  responses: {
    200: { content: { 'application/json': T } }
    default: { content: { 'application/json': { detail: string } } }
  }
}

// TatNet self-hosted routes use Studio authentication at the gateway.
export type paths = ReplicationCompatiblePaths & {
  '/v1/projects/default/secret-key-rotation': {
    put?: never
    delete?: never
    options?: never
    head?: never
    patch?: never
    trace?: never
    get: RotationResponse<{ operation_id: string; pending: boolean }>
    post: RotationResponse<{ rotated: boolean }> & {
      requestBody: { content: { 'application/json': { operation_id: string } } }
    }
  }
}
