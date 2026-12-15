import { PgMetaDatabaseError, type WrappedResult } from './types'

// One Studio process serves one managed database. Leave two of the owner's
// four connections available for cron, metadata requests and other clients.
const waiting = new Set<() => void>()
let active = 0

async function acquire() {
  if (active < 2) {
    active++
    return true
  }
  if (waiting.size >= 16) return false
  return new Promise<boolean>((resolve) => {
    const resume = () => {
      clearTimeout(timer)
      resolve(true)
    }
    const timer = setTimeout(() => {
      waiting.delete(resume)
      resolve(false)
    }, 3000)
    waiting.add(resume)
  })
}

export async function withOwnerQueryLimit<T>(
  run: () => Promise<WrappedResult<T>>
): Promise<WrappedResult<T>> {
  if (!(await acquire())) {
    const message = 'Studio is busy. This query did not start. Try again shortly.'
    return { data: undefined, error: new PgMetaDatabaseError(message, 'STUDIO_BUSY', 409, message) }
  }
  try {
    return await run()
  } finally {
    const next = waiting.values().next().value
    if (next) {
      waiting.delete(next)
      next()
    } else {
      active--
    }
  }
}
