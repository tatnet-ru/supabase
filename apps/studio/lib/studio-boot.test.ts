import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

import { isManagedOwner } from './managed-owner'
import { storageBootRetry } from './studio-boot'
import { shouldRenderStudioTag } from './studio-preloads'

const ref = '0123456789abcdef0123456789abcdef'

it('only treats project-specific owners as managed', () => {
  expect(isManagedOwner('owner_' + ref)).toBe(true)
  for (const role of [
    undefined,
    'postgres',
    'supabase_admin',
    'owner_test',
    'owner_' + ref + '_ro',
  ]) {
    expect(isManagedOwner(role)).toBe(false)
  }
})

function fixture() {
  const values = new Map<string, string>()
  const location = {
    hostname: ref + '.supa.tatnet.cloud',
    pathname: '/project/default/storage/files/policies',
    href: 'initial',
    reload: vi.fn(),
  }
  const loader = { isConnected: true }
  const document = {
    getElementById: () => loader,
    hidden: false,
    querySelector: vi.fn<() => { getAttribute: () => string } | null>(() => null),
    createElement: () => ({}),
    head: { appendChild: vi.fn() },
  }
  const navigator = { onLine: true }
  const sessionStorage = {
    getItem: values.get.bind(values),
    setItem: values.set.bind(values),
  }
  const run = (beforeTimeout?: () => void) =>
    runInNewContext(storageBootRetry, {
      location,
      document,
      navigator,
      sessionStorage,
      setTimeout: (fn: () => void) => {
        beforeTimeout?.()
        fn()
      },
    })
  return { run, location, loader, document, navigator, sessionStorage }
}

it('retries a stalled document only once even across another failed boot', () => {
  const { run, location } = fixture()
  run()
  run()
  expect(location.reload).toHaveBeenCalledTimes(1)
})

it.each(['hidden', 'offline', 'hydrated', 'navigated', 'editor', 'external', 'blocked'])(
  'leaves a %s tab alone',
  (state) => {
    const { run, location, document, navigator, loader, sessionStorage } = fixture()
    if (state === 'hidden') document.hidden = true
    if (state === 'offline') navigator.onLine = false
    if (state === 'hydrated') loader.isConnected = false
    if (state === 'editor') location.pathname = '/project/default/sql/new'
    if (state === 'external') location.hostname = 'localhost'
    if (state === 'blocked')
      sessionStorage.getItem = () => {
        throw new Error('disabled')
      }
    run(() => {
      if (state === 'navigated') location.href = 'changed'
    })
    expect(location.reload).not.toHaveBeenCalled()
  }
)

it('keeps the entry and styles but lets imports load the other 259 chunks after authentication', () => {
  const links = Array.from({ length: 259 }, (_, i) => ({
    tag: 'link',
    attrs: { rel: 'modulepreload', href: '/assets/dep' + i + '-abcd1234.js' },
  }))
  const entry = {
    tag: 'link',
    attrs: { rel: 'modulepreload', href: '/assets/index-A0_a-Xyz.js' },
  }
  const styles = {
    tag: 'link',
    attrs: { rel: 'stylesheet', href: '/assets/index-aabbccdd.css' },
  }
  const script = { tag: 'script' }
  const other = {
    tag: 'link',
    attrs: { rel: 'modulepreload', href: '/external/module.js' },
  }
  expect([entry, ...links, styles, script, other].filter(shouldRenderStudioTag)).toEqual([
    entry,
    styles,
    script,
    other,
  ])
})

it('preloads only the fixed Storage policy query on a managed Policies document', () => {
  const { run, document, location } = fixture()
  run()
  expect(document.head.appendChild).toHaveBeenCalledWith({
    rel: 'preload',
    as: 'fetch',
    crossOrigin: 'use-credentials',
    href: '/api/platform/pg-meta/default/policies?schema=storage',
  })
  document.hidden = true
  run()
  document.hidden = false
  location.pathname = '/project/default'
  run()
  location.pathname = '/project/default/storage/files/policies'
  location.hostname = 'localhost'
  run()
  expect(document.head.appendChild).toHaveBeenCalledTimes(1)
})

it('only starts the matching build manifest for a visible Policies tab', () => {
  const { run, document } = fixture()
  document.querySelector.mockReturnValue({ getAttribute: () => '/assets/index-aabbccdd.js' })
  run()
  expect(document.head.appendChild).toHaveBeenLastCalledWith({
    async: true,
    src: '/assets/studio-policies-aabbccdd.js',
  })
  document.hidden = true
  run()
  expect(document.head.appendChild).toHaveBeenCalledTimes(2)
})
