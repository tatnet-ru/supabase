export const isManagedStudioHost = (hostname: string) =>
  /^[a-f0-9]{32}\.supa\.tatnet\.cloud$/.test(hostname)

// Restoring a browser window can make the dashboard visible without focusing it.
// Avoid waking an idle project until the window actually receives focus.
export function listenForStudioFocus(notify: () => void) {
  const resume = () => {
    window.removeEventListener('focus', resume)
    notify()
  }
  const onVisibilityChange = () => {
    window.removeEventListener('focus', resume)
    if (
      document.visibilityState === 'visible' &&
      /^\/project\/default\/?$/.test(location.pathname) &&
      !document.hasFocus()
    ) {
      window.addEventListener('focus', resume)
      return
    }
    notify()
  }
  window.addEventListener('visibilitychange', onVisibilityChange)
  return () => {
    window.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('focus', resume)
  }
}

// Compare entry chunks between tabs without polling (which would keep the
// VM awake). Never silently reload a tab that may contain unsaved SQL.
export function listenForStudioUpdate(notify: () => void) {
  const entry = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src^="/assets/index-"]'
  )?.src
  if (!entry || !('BroadcastChannel' in window)) return
  try {
    const channel = new BroadcastChannel('tatnet-studio-client')
    channel.onmessage = ({ data }) => {
      if (typeof data === 'string' && data !== entry) notify()
    }
    channel.postMessage(entry)
    return () => channel.close()
  } catch {
    // Partitioned or restricted browser contexts may block messaging.
    return
  }
}
