// Chromium can challenge every speculative module in the first HTTP/2
// batch before Basic Auth for /assets/ is established. Let the entry's
// static imports request those dependencies after the entry arrives.
export function shouldRenderStudioTag(tag: {
  tag: string
  attrs?: { rel?: string; href?: string }
}) {
  if (tag.tag !== 'link' || tag.attrs?.rel !== 'modulepreload') return true
  const href = tag.attrs.href ?? ''
  return !href.startsWith('/assets/') || /^\/assets\/index-[\w-]{8}\.js$/.test(href)
}
