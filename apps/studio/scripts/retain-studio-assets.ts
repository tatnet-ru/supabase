import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Run after Vite emits the client, before Nitro indexes public files.
// Keep one generation, including transitive imports, without chaining older releases.
export function retainStudioAssets(publicDir: string, previousOutput: string) {
  const assets = join(publicDir, 'assets')
  const inventory = 'studio-assets.json'
  const previousAssets = join(previousOutput, 'public', 'assets')
  const previousInventory = join(previousOutput, inventory)
  const isChunk = (name: string) => /^[^/\\]+-[\w-]{8}\.(js|css)$/.test(name)
  const current = new Set(readdirSync(assets).filter(isChunk))
  // Images built before this hook only contain their own assets.
  const previous: string[] = existsSync(previousInventory)
    ? JSON.parse(readFileSync(previousInventory, 'utf8'))
    : readdirSync(previousAssets)
  for (const name of previous) {
    if (isChunk(name) && !current.has(name)) {
      copyFileSync(join(previousAssets, name), join(assets, name))
    }
  }
  writeFileSync(join(publicDir, '..', inventory), JSON.stringify([...current]))
}
