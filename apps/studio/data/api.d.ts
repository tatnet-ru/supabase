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
type AuthUserPath = '/platform/auth/{ref}/users/{id}'
type AuthUserRoute = ReplicationCompatiblePaths[AuthUserPath]

export type paths = Omit<ReplicationCompatiblePaths, AuthUserPath> & {
  '/platform/auth/{ref}/users/{id}': Omit<AuthUserRoute, 'patch'> & {
    patch: Omit<AuthUserRoute['patch'], 'requestBody'> & {
      requestBody: {
        content: { 'application/json': import('./auth/user-update-schema').UserUpdateBody }
      }
    }
  }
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
