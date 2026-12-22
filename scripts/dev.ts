import { join, resolve } from 'node:path'

/**
 * Lightweight Bun dev/build loop: rebuilds the plugin bundle whenever source
 * files change. If PI_BOT_URL and PI_BOT_TOKEN are present, pushes the build
 * to a running Pi Bot dev plugin through `/api/dev/push`.
 */
const root = resolve(import.meta.dir, '..')
const dist = join(root, 'dist')

async function sha256(bytes: Uint8Array): Promise<string> {
  return new Bun.CryptoHasher('sha256').update(bytes).digest('hex')
}

async function buildAndPush() {
  const proc = Bun.spawn(['bun', 'run', join(root, 'scripts/build.ts')], { stdout: 'inherit', stderr: 'inherit' })
  const code = await proc.exited
  if (code !== 0) return
  const url = process.env.PI_BOT_URL
  const token = process.env.PI_BOT_TOKEN
  if (!url || !token) return
  try {
    const manifest = await Bun.file(join(dist, 'manifest.json')).json()
    const form = new FormData()
    form.set('manifest', JSON.stringify(manifest))
    form.set('plugin.js', new Blob([await Bun.file(join(dist, 'plugin.js')).bytes()]), 'plugin.js')
    for (const [name, digest] of Object.entries(manifest.files as Record<string, string>)) {
      if (name === 'plugin.js') continue
      const bytes = await Bun.file(join(dist, name)).bytes()
      if ((await sha256(bytes)) !== digest) throw new Error('digest mismatch: ' + name)
      form.set(name, new Blob([bytes]), name)
    }
    const res = await fetch(new URL('/api/dev/push', url), {
      method: 'POST',
      headers: { 'X-Pi': '1', Authorization: 'Bearer ' + token },
      body: form,
      redirect: 'error',
    })
    const result = await res.json()
    if (!res.ok) throw new Error(result.error || 'push failed')
    console.log(`[pi-bot] ${result.id} · ${String(result.digest).slice(0, 10)}${result.running ? ' 已热加载' : ' 已同步（插件已停用）'}`)
  } catch (error: any) {
    console.error('[pi-bot] push failed:', error?.message || error)
  }
}

await buildAndPush()
if (process.argv.includes('--watch')) {
  const watcher = Bun.spawn(['bun', '--watch', join(root, 'scripts/build.ts')], { stdout: 'inherit', stderr: 'inherit' })
  await watcher.exited
}
