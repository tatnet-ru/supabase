/** @vitest-environment jsdom */

import { afterEach, expect, it, vi } from 'vitest'

import { listenForStudioFocus, listenForStudioUpdate } from './studio-focus'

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

it('only warns when a new tab announces a different Studio entry chunk', () => {
  const script = document.createElement('script')
  script.type = 'module'
  script.src = '/assets/index-1234ABcd.js'
  document.head.append(script)
  const close = vi.fn()
  const postMessage = vi.fn()
  const notify = vi.fn()
  let receive: (event: { data: string }) => void = () => {}
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      postMessage = postMessage
      close = close
      set onmessage(fn: typeof receive) {
        receive = fn
      }
    }
  )
  try {
    const stop = listenForStudioUpdate(notify)
    expect(postMessage).toHaveBeenCalledWith(script.src)
    receive({ data: script.src })
    expect(notify).not.toHaveBeenCalled()
    receive({ data: '/assets/index-5678EFgh.js' })
    expect(notify).toHaveBeenCalledTimes(1)
    stop?.()
    expect(close).toHaveBeenCalledOnce()
  } finally {
    script.remove()
  }
})
