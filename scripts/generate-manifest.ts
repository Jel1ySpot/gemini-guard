import { join, resolve } from 'node:path'

/**
 * Utility that prints the manifest settings block from the canonical schema.
 * `manifest.json` is the source of truth for Pi Bot packaging; keep it in sync
 * with `src/settings/schema.ts` when adding new settings.
 */
const root = resolve(import.meta.dir, '..')
const manifest = await Bun.file(join(root, 'manifest.json')).json()
console.log(JSON.stringify({ id: manifest.id, version: manifest.version, settingKeys: Object.keys(manifest.settings || {}) }, null, 2))
