import { safeSql } from '@supabase/pg-meta/src/pg-format'
import { useQuery } from '@tanstack/react-query'

import { databaseKeys } from './keys'
import { unguarded } from '@/data/fetchers'
import { executeSql } from '@/data/sql/execute-sql-mutation'
import { useSelectedProjectQuery } from '@/hooks/misc/useSelectedProject'
import { PROJECT_STATUS } from '@/lib/constants'
import type { StudioError } from '@/lib/errors/studio-errors'
import { isManagedOwner } from '@/lib/managed-owner'
import type { UseCustomQueryOptions } from '@/types'

export type SupamonitorEnabledVariables = {
  projectRef?: string
  connectionString?: string | null
}

export async function getSupamonitorEnabled({
  projectRef,
  connectionString,
}: SupamonitorEnabledVariables) {
  const { result } = await executeSql<{ libraries: string }[]>({
    projectRef,
    connectionString,
    sqlOrigin: 'studio',
    queryName: 'supamonitor-enabled',
    sql: safeSql`SELECT current_setting('shared_preload_libraries', true) AS libraries`,
    grant: unguarded.migrating,
  })

  const libraries = result[0]?.libraries ?? ''
  return libraries.split(',').some((lib) => lib.trim() === 'supamonitor')
}

export type SupamonitorEnabledData = Awaited<ReturnType<typeof getSupamonitorEnabled>>
export type SupamonitorEnabledError = StudioError

export const useSupamonitorEnabledQuery = <TData = SupamonitorEnabledData>(
  { projectRef, connectionString }: SupamonitorEnabledVariables,
  {
    enabled = true,
    ...options
  }: UseCustomQueryOptions<SupamonitorEnabledData, SupamonitorEnabledError, TData> = {}
) => {
  const { data: project } = useSelectedProjectQuery()
  // Reading shared_preload_libraries requires cluster privileges. Managed
  // projects use pg_stat_statements without probing that setting.
  const canProbe =
    project?.status === PROJECT_STATUS.ACTIVE_HEALTHY && !isManagedOwner(project.studioDatabaseRole)

  return useQuery<SupamonitorEnabledData, SupamonitorEnabledError, TData>({
    queryKey: databaseKeys.supamonitorEnabled(projectRef),
    queryFn: () => getSupamonitorEnabled({ projectRef, connectionString }),
    enabled: enabled && typeof projectRef !== 'undefined' && canProbe,
    ...options,
  })
}
