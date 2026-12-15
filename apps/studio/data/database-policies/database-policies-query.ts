import pgMeta, { type PGPolicy } from '@supabase/pg-meta'
import { useQuery } from '@tanstack/react-query'

import { executeSql } from '../sql/execute-sql-mutation'
import { databasePoliciesKeys } from './keys'
import type { Policy } from '@/components/interfaces/Database/Policies/PolicyTableRow/PolicyTableRow.utils'
import { readResponseError } from '@/data/error-classification'
import { fetchHandler, handleError, unguarded } from '@/data/fetchers'
import { isManagedStudioHost } from '@/data/studio-focus'
import { useSelectedProjectQuery } from '@/hooks/misc/useSelectedProject'
import { PROJECT_STATUS } from '@/lib/constants'
import type { StudioError } from '@/lib/errors/studio-errors'
import { storagePoliciesURL } from '@/lib/studio-boot'
import type { UseCustomQueryOptions } from '@/types'

type DatabasePoliciesVariables = {
  projectRef?: string
  connectionString?: string | null
  schemas?: string[]
}

export async function getDatabasePolicies(
  { projectRef, connectionString, schemas }: DatabasePoliciesVariables,
  signal?: AbortSignal,
  headersInit?: HeadersInit
) {
  if (!projectRef) throw new Error('projectRef is required')

  if (
    projectRef === 'default' &&
    schemas?.length === 1 &&
    schemas[0] === 'storage' &&
    !headersInit &&
    typeof window !== 'undefined' &&
    isManagedStudioHost(window.location.hostname)
  ) {
    const response = await fetchHandler(storagePoliciesURL, {
      signal,
      credentials: 'include',
    })
    if (!response.ok) {
      handleError(
        readResponseError({
          status: response.status,
          headers: response.headers,
          text: await response.text(),
          endpoint: storagePoliciesURL,
          method: 'GET',
        })
      )
    }
    const rows: PGPolicy[] = await response.json()
    return rows.filter((policy) => policy.schema === 'storage')
  }

  const { sql } = pgMeta.policies.list({ includedSchemas: schemas })
  const { result } = await executeSql(
    {
      projectRef,
      connectionString,
      sqlOrigin: 'studio',
      queryName: 'policies',
      sql,
      queryKey: ['policies', schemas],
      grant: unguarded.migrating,
    },
    signal,
    headersInit
  )

  return result as PGPolicy[]
}

export type DatabasePoliciesData = Awaited<ReturnType<typeof getDatabasePolicies>>
export type DatabasePoliciesError = StudioError

function markSavedPolicySafe(policy: DatabasePoliciesData[number]): Policy {
  return policy as Policy
}

export const useDatabasePoliciesQuery = <TData = Policy[]>(
  { projectRef, connectionString, schemas }: DatabasePoliciesVariables,
  { enabled = true, ...options }: UseCustomQueryOptions<Policy[], DatabasePoliciesError, TData> = {}
) => {
  const { data: project } = useSelectedProjectQuery()
  const isActive = project?.status === PROJECT_STATUS.ACTIVE_HEALTHY

  return useQuery<Policy[], DatabasePoliciesError, TData>({
    queryKey: databasePoliciesKeys.list(projectRef, schemas),
    queryFn: ({ signal }) =>
      getDatabasePolicies({ projectRef, connectionString, schemas }, signal).then((data) =>
        data.map(markSavedPolicySafe)
      ),
    enabled: enabled && typeof projectRef !== 'undefined' && isActive,
    ...options,
  })
}
