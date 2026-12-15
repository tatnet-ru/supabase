export const storagePoliciesURL = '/api/platform/pg-meta/default/policies?schema=storage'

// This must run even when a pending static import prevents the client from
// executing. Restrict retries to the initial, read-only Storage document.
export const storageBootRetry = `
(() => {
  if (!/^[a-f0-9]{32}\\.supa\\.tatnet\\.cloud$/.test(location.hostname) ||
      !/^\\/project\\/default\\/storage\\/files\\/policies\\/?$/.test(location.pathname)) return
  const loader = document.getElementById('studio-shell-loader')
  if (!loader) return
  // Start the authenticated read before the client imports and project query.
  // The browser consumes this once for the matching fetch, including no-store.
  if (!document.hidden) {
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'fetch'
    link.crossOrigin = 'use-credentials'
    link.href = '${storagePoliciesURL}'
    document.head.appendChild(link)
    // Only the small manifest joins the initial Basic Auth challenge.
    // Its children load after /assets/ has authenticated successfully.
    const entry = document.querySelector('link[rel="modulepreload"][href^="/assets/index-"]')?.getAttribute('href')
    if (entry && /^\\/assets\\/index-[\\w-]{8}\\.js$/.test(entry)) {
      const script = document.createElement('script')
      script.async = true
      script.src = entry.replace('/index-', '/studio-policies-')
      document.head.appendChild(script)
    }
  }
  const url = location.href
  setTimeout(() => {
    if (!loader.isConnected || location.href !== url || document.hidden || !navigator.onLine) return
    try {
      const key = 'studio:storage-boot-retry'
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
      location.reload()
    } catch {}
  }, 18000)
})()
`
