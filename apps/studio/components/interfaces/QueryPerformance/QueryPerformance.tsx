import { useParams } from 'common'
import { useEffect } from 'react'

import { QueryPerformanceInfiniteHook } from './useQueryPerformanceQuery'
import { WithStatements } from './WithStatements/WithStatements'
import type { DbQueryHook } from '@/hooks/analytics/useDbQuery'
import { useDatabaseSelectorStateSnapshot } from '@/state/database-selector'

interface QueryPerformanceProps {
  queryPerformanceQuery: QueryPerformanceInfiniteHook
  queryMetrics: DbQueryHook
}

export const QueryPerformance = ({
  queryPerformanceQuery,
  queryMetrics,
}: QueryPerformanceProps) => {
  const { ref } = useParams()
  const state = useDatabaseSelectorStateSnapshot()

  useEffect(() => {
    state.setSelectedDatabaseId(ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref])

  return (
    <WithStatements queryPerformanceQuery={queryPerformanceQuery} queryMetrics={queryMetrics} />
  )
}
