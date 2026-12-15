/** @vitest-environment jsdom */

import { afterEach, expect, it, vi } from 'vitest'

import { listenForStudioFocus } from './studio-focus'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('defers a passive dashboard restore until focus and drops pending listeners on cleanup', () => {
  vi.stubGlobal('location', { pathname: '/project/default/' })
  vi.spyOn(document, 'hasFocus').mockReturnValue(false)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  const notify = vi.fn()
  const stop = listenForStudioFocus(notify)
  window.dispatchEvent(new Event('visibilitychange'))
  expect(notify).not.toHaveBeenCalled()
  window.dispatchEvent(new Event('focus'))
  window.dispatchEvent(new Event('focus'))
  expect(notify).toHaveBeenCalledTimes(1)
  window.dispatchEvent(new Event('visibilitychange'))
  stop()
  window.dispatchEvent(new Event('focus'))
  expect(notify).toHaveBeenCalledTimes(1)
})

it('preserves normal visibility events on editor pages', () => {
  vi.stubGlobal('location', { pathname: '/project/default/sql/new' })
  vi.spyOn(document, 'hasFocus').mockReturnValue(false)
  const notify = vi.fn()
  const stop = listenForStudioFocus(notify)
  window.dispatchEvent(new Event('visibilitychange'))
  stop()
  expect(notify).toHaveBeenCalledOnce()
})
