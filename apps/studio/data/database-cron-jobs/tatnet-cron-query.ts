import { safeSql } from '@supabase/pg-meta'
import { useQuery } from '@tanstack/react-query'

import { databaseCronJobsKeys } from './keys'
import type { ConnectionVars } from '@/data/common.types'
import { grantedQueryOptions, type GrantedQueryCallerOptions } from '@/data/granted-query-options'
import { executeSql } from '@/data/sql/execute-sql-mutation'
import { IS_PLATFORM } from '@/lib/constants'
import type { StudioError } from '@/lib/errors/studio-errors'
import { useGrant, type GrantFor } from '@/lib/grants'

export type TatnetCronVariables = ConnectionVars
export type TatnetCronError = StudioError
type TatnetCronGrant = GrantFor<'post', '/platform/pg-meta/{ref}/query', 'read'>

async function getTatnetCron(
  { projectRef, connectionString, grant }: TatnetCronVariables & { grant: TatnetCronGrant },
  signal?: AbortSignal
) {
  if (!projectRef) throw new Error('Project ref is required')

  // TatNet runs a compatible scheduler per project database. pg_cron itself
  // can only be installed in the shared cluster's configured database.
  const { result } = await executeSql<Array<{ is_tatnet_cron: boolean }>>(
    {
      projectRef,
      connectionString,
      sqlOrigin: 'studio',
      queryName: 'tatnet-cron-detection',
      sql: safeSql`
        SELECT
          to_regclass('cron.job') IS NOT NULL
          AND to_regclass('cron.job_run_details') IS NOT NULL
          AND to_regprocedure('cron.tatnet_valid_schedule(text)') IS NOT NULL
          AND to_regprocedure('cron.schedule(text,text,text)') IS NOT NULL
          AND to_regprocedure('cron.unschedule(bigint)') IS NOT NULL
          AS is_tatnet_cron;
      `,
      queryKey: databaseCronJobsKeys.tatnet(projectRef),
      grant,
    },
    signal
  )

  return result[0]?.is_tatnet_cron === true
}

export type TatnetCronData = Awaited<ReturnType<typeof getTatnetCron>>

const tatnetCronQueryOptions = (
  { projectRef, connectionString, grant }: TatnetCronVariables & { grant?: TatnetCronGrant },
  options: GrantedQueryCallerOptions<
    TatnetCronData,
    TatnetCronError,
    TatnetCronData,
    ReturnType<typeof databaseCronJobsKeys.tatnet>
  >
) =>
  grantedQueryOptions(
    {
      queryKey: databaseCronJobsKeys.tatnet(projectRef),
      queryFn:
        !IS_PLATFORM && projectRef && grant
          ? ({ signal }) => getTatnetCron({ projectRef, connectionString, grant }, signal)
          : undefined,
    },
    options
  )

export const useTatnetCronQuery = (
  variables: TatnetCronVariables,
  { enabled = true }: { enabled?: boolean } = {}
) => {
  const access = useGrant(
    'POST /platform/pg-meta/{ref}/query',
    { projectRef: variables.projectRef },
    { variant: 'read' }
  )
  return useQuery(tatnetCronQueryOptions({ ...variables, grant: access.grant }, { enabled }))
}
