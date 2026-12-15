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
