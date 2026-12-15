import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

import { retainStudioAssets } from '../retain-studio-assets'

it('retains the last client graph exactly once, without replacing current assets or exposing maps', () => {
  const root = mkdtempSync(join(tmpdir(), 'studio-assets-'))
  const build = (version: string, names: string[]) => {
    const dir = join(root, version, 'public')
    mkdirSync(join(dir, 'assets'), { recursive: true })
    for (const name of names) writeFileSync(join(dir, 'assets', name), version)
    return dir
  }
  try {
    const menu = 'ObservabilityMenu-DSnYYkJP.js'
    const shared = 'ProductMenuShortcuts-BhhK8GXt.js'
    const style = 'index-12345678.css'
    build('a', [menu, shared, style, menu + '.map', 'index.html', 'unhashed.js'])
    const b = build('b', [shared])
    retainStudioAssets(b, join(root, 'a'))
    expect(readdirSync(join(b, 'assets')).sort()).toEqual([menu, shared, style].sort())
    expect(readFileSync(join(b, 'assets', shared), 'utf8')).toBe('b')
    const c = build('c', [])
    retainStudioAssets(c, join(root, 'b'))
    expect(readdirSync(join(c, 'assets'))).toEqual([shared])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
