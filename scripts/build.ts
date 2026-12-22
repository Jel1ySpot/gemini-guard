import { join, resolve } from 'node:path'
import { mkdir, rm, readdir, lstat } from 'node:fs/promises'

const root = resolve(import.meta.dir, '..')
const out = join(root, 'dist')

async function listAssets(dir = join(root, 'assets')): Promise<string[]> {
  try {
    if (!(await lstat(dir)).isDirectory()) return []
  } catch {
    return []
  }
  const files: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      for (const child of await listAssets(path)) {
        files.push(entry.name + '/' + child)
      }
    } else if (entry.isFile()) {
      files.push(entry.name)
    }
  }
  return files
}

async function sha256(bytes: Uint8Array): Promise<string> {
  return new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
}

const result = await Bun.build({
  entrypoints: [join(root, 'src/index.ts')],
  target: 'browser',
  format: 'esm',
  splitting: false,
  minify: false,
  throw: true,
})
if (result.outputs.length !== 1) throw new Error('Plugin build must produce exactly one JS bundle')
const js = new Uint8Array(await result.outputs[0]!.arrayBuffer())

const meta = await Bun.file(join(root, 'manifest.json')).json()
const files: Record<string, string> = {}
files['plugin.js'] = await sha256(js)
const assetFiles = await listAssets()
const assets = new Map<string, Uint8Array>()
for (const name of assetFiles) {
  const bytes = await Bun.file(join(root, 'assets', name)).bytes()
  const key = 'assets/' + name
  assets.set(key, bytes)
  files[key] = await sha256(bytes)
}

const manifest = { ...meta, files }
const manifestText = JSON.stringify(manifest, null, 2) + '\n'
let total = js.byteLength
for (const bytes of assets.values()) total += bytes.byteLength
if (Buffer.byteLength(manifestText) > 65536) throw new Error('manifest.json exceeds 64 KiB')
if (total > 16 * 1024 * 1024) throw new Error('plugin package exceeds 16 MiB')

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })
await Bun.write(join(out, 'plugin.js'), js)
for (const [key, bytes] of assets) {
  await Bun.write(join(out, key), bytes, { createPath: true })
}
await Bun.write(join(out, 'manifest.json'), manifestText)
console.log(`Built dist/plugin.js (${js.byteLength} bytes), manifest id=${manifest.id} version=${manifest.version}`)
