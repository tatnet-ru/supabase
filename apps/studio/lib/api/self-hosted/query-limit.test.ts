import { expect, it, vi } from 'vitest'

import { withOwnerQueryLimit } from './query-limit'

it('bounds concurrent work and hands off slots even after a failure', async () => {
  let active = 0
  let peak = 0
  const started: number[] = []
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, (_, i) =>
      withOwnerQueryLimit(async () => {
        started.push(i)
        peak = Math.max(peak, ++active)
        await Promise.resolve()
        active--
        if (i === 0) throw new Error('connection lost')
        return { data: i, error: undefined }
      })
    )
  )
  expect(results[0].status).toBe('rejected')
  expect(started).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  expect(peak).toBe(2)
})

it('never runs a timed out request after a slot becomes available', async () => {
  vi.useFakeTimers()
  try {
    const run = vi.fn(async () => ({ data: true, error: undefined }))
    const hold = () =>
      withOwnerQueryLimit(async () => {
        await new Promise((resolve) => setTimeout(resolve, 4000))
        return { data: true, error: undefined }
      })
    const pending = Promise.all([hold(), hold(), withOwnerQueryLimit(run)])
    await vi.runAllTimersAsync()
    expect((await pending)[2].error).toMatchObject({ statusCode: 409 })
    expect(run).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})
