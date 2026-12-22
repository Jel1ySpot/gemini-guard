// @ts-nocheck
import opentype from 'opentype.js'
import { IMAGE_LIMITS } from './limits.ts'

export interface RenderedPage {
  dataUrl: string
  bytes: number
  lines: number
}

type Font = any

let cachedFont: Font | null = null
let fontLoading: Promise<Font | null> | null = null
let fontLoadTried = false

const FONT_CANDIDATES = [
  (typeof process !== 'undefined' && process.env && process.env.GEMINI_GUARD_FONT) || '',
  '/mnt/c/Windows/Fonts/simhei.ttf',
  '/mnt/c/Windows/Fonts/msyh.ttf',
  '/mnt/c/Windows/Fonts/msyhbd.ttf',
  '/mnt/c/Windows/Fonts/simkai.ttf',
  '/mnt/c/Windows/Fonts/simsun.ttf',
  '/mnt/c/Windows/Fonts/Deng.ttf',
  '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
  '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc',
  '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
  '/usr/share/fonts/truetype/arphic/uming.ttc',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/usr/share/fonts/truetype/ubuntu/Ubuntu-R.ttf',
  '/usr/share/fonts/truetype/ubuntu/Ubuntu-R.ttf',
]

function findFcFont(): string {
  try {
    const proc = Bun.spawnSync(['fc-match', '-f', '%{file}', ':lang=zh'], { stdout: 'pipe', stderr: 'ignore' })
    const path = new TextDecoder().decode(proc.stdout).trim()
    if (path) return path
  } catch {
    /* fc-match may be unavailable */
  }
  return ''
}


function extractFirstTtcFont(ttc: Uint8Array): Uint8Array | null {
  try {
    if (ttc.length < 16) return null
    const view = new DataView(ttc.buffer, ttc.byteOffset, ttc.byteLength)
    const numFonts = view.getUint32(8)
    if (!numFonts) return null
    const dirOffset = view.getUint32(12)
    const numTables = view.getUint16(dirOffset + 4)
    const dirSize = 12 + numTables * 16
    const records: Array<{ tag: number; checksum: number; offset: number; length: number; newOffset: number }> = []
    let cursor = dirSize
    for (let i = 0; i < numTables; i++) {
      const rec = dirOffset + 12 + i * 16
      const tag = view.getUint32(rec)
      const checksum = view.getUint32(rec + 4)
      const offset = view.getUint32(rec + 8)
      const length = view.getUint32(rec + 12)
      const newOffset = cursor
      cursor += Math.ceil(length / 4) * 4
      records.push({ tag, checksum, offset, length, newOffset })
    }
    const out = new Uint8Array(cursor)
    out.set(ttc.subarray(dirOffset, dirOffset + 12), 0)
    const outView = new DataView(out.buffer)
    for (let i = 0; i < records.length; i++) {
      const rec = 12 + i * 16
      const r = records[i]!
      outView.setUint32(rec, r.tag)
      outView.setUint32(rec + 4, r.checksum)
      outView.setUint32(rec + 8, r.newOffset)
      outView.setUint32(rec + 12, r.length)
      out.set(ttc.subarray(r.offset, r.offset + r.length), r.newOffset)
    }
    return out
  } catch {
    return null
  }
}

function bundledFontCandidates(): string[] {
  const result: string[] = []
  try {
    const here = import.meta.url
    if (here && here.startsWith('file:')) {
      const pathname = decodeURIComponent(new URL(here).pathname)
      const dir = pathname.slice(0, pathname.lastIndexOf('/'))
      result.push(dir + '/assets/fonts/NotoSansSC-Regular.otf')
      result.push(dir + '/../../assets/fonts/NotoSansSC-Regular.otf')
    }
  } catch {
    /* bundlers without import.meta.url fall back to system fonts */
  }
  return result
}

async function loadFont(): Promise<Font | null> {
  const fc = findFcFont()
  const candidates = [...new Set([...bundledFontCandidates(), ...FONT_CANDIDATES, fc].filter(Boolean))]
  for (const path of candidates) {
    try {
      const file = Bun.file(path)
      if (!(await file.exists())) continue
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (bytes.length < 12) continue
      let fontBytes = bytes
      if (bytes[0] === 0x74 && bytes[1] === 0x74 && bytes[2] === 0x63 && bytes[3] === 0x66) {
        const extracted = extractFirstTtcFont(bytes)
        if (!extracted) continue
        fontBytes = extracted
      }
      const font = opentype.parse(fontBytes.buffer.slice(fontBytes.byteOffset, fontBytes.byteOffset + fontBytes.byteLength))
      if (!font || !font.tables) continue
      try {
        if (typeof font.charToGlyphIndex === 'function' && font.charToGlyphIndex('你') === 0) continue
      } catch {
        /* accept fonts that cannot report coverage */
      }
      return font
    } catch {
      /* try next font */
    }
  }
  return null
}

async function ensureFont(): Promise<Font | null> {
  if (cachedFont) return cachedFont
  if (fontLoading) return fontLoading
  if (fontLoadTried) return null
  fontLoading = loadFont().then(font => {
    cachedFont = font
    fontLoadTried = true
    fontLoading = null
    return font
  })
  return fontLoading
}

function charWidth(ch: string): number {
  const code = ch.codePointAt(0) ?? 0
  return code > 0x2e7f ? 21 : 11
}

export function wrapLines(text: string, width: number): string[] {
  const lines: string[] = []
  for (const paragraph of String(text).replace(/\r\n/g, '\n').split('\n')) {
    if (paragraph === '') {
      lines.push('')
      continue
    }
    let line = ''
    let lineWidth = 0
    for (const character of paragraph) {
      const w = charWidth(character)
      if (line && lineWidth + w > width) {
        lines.push(line)
        line = character
        lineWidth = w
      } else {
        line += character
        lineWidth += w
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

export function paginate(text: string): string[][] {
  const lines = wrapLines(text, IMAGE_LIMITS.width - IMAGE_LIMITS.margin * 2)
  const pages: string[][] = []
  let page: string[] = []
  let runes = 0
  const flush = () => {
    if (!page.length) return
    pages.push(page)
    page = []
    runes = 0
  }
  for (const line of lines) {
    const n = Array.from(line).length
    if (page.length && (page.length >= IMAGE_LIMITS.maxLines || runes + n > IMAGE_LIMITS.maxRunes)) flush()
    page.push(line)
    runes += n
  }
  flush()
  return pages.length ? pages : [['']]
}

export function dataUrlBytes(url: string): number {
  const comma = String(url).indexOf(',')
  const length = comma >= 0 ? url.length - comma - 1 : url.length
  return Math.floor(length * 3 / 4)
}

class Bitmap {
  width: number
  height: number
  data: Uint8Array
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.data = new Uint8Array(width * height * 4)
    this.data.fill(255)
  }
  fillRect(x: number, y: number, w: number, h: number, r: number, g: number, b: number) {
    const x0 = Math.max(0, Math.floor(x))
    const y0 = Math.max(0, Math.floor(y))
    const x1 = Math.min(this.width, Math.ceil(x + w))
    const y1 = Math.min(this.height, Math.ceil(y + h))
    for (let py = y0; py < y1; py++) {
      let idx = (py * this.width + x0) * 4
      for (let px = x0; px < x1; px++) {
        this.data[idx] = r
        this.data[idx + 1] = g
        this.data[idx + 2] = b
        this.data[idx + 3] = 255
        idx += 4
      }
    }
  }
  fillPolygons(polygons: number[][][], r = 24, g = 24, b = 27) {
    const edges: Array<[number, number, number, number]> = []
    let minY = this.height
    let maxY = 0
    for (const poly of polygons) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]!
        const c = poly[(i + 1) % poly.length]!
        if (a[1] === c[1]) continue
        edges.push([a[0], a[1], c[0], c[1]])
        minY = Math.min(minY, a[1], c[1])
        maxY = Math.max(maxY, a[1], c[1])
      }
    }
    if (!edges.length) return
    const y0 = Math.max(0, Math.floor(minY))
    const y1 = Math.min(this.height - 1, Math.ceil(maxY))
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5
      const xs: number[] = []
      for (const [x1, y1e, x2, y2e] of edges) {
        if ((y1e <= sy && y2e > sy) || (y2e <= sy && y1e > sy)) {
          xs.push(x1 + (sy - y1e) * (x2 - x1) / (y2e - y1e))
        }
      }
      if (!xs.length) continue
      xs.sort((a, b) => a - b)
      let row = y * this.width * 4
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.max(0, Math.ceil(xs[i]! - 0.5))
        const xb = Math.min(this.width - 1, Math.floor(xs[i + 1]! - 0.5))
        for (let x = xa; x <= xb; x++) {
          const idx = row + x * 4
          this.data[idx] = r
          this.data[idx + 1] = g
          this.data[idx + 2] = b
          this.data[idx + 3] = 255
        }
      }
    }
  }
}

function flattenPath(path: any, steps = 8): number[][][] {
  const polygons: number[][][] = []
  let current: number[][] = []
  let cx = 0
  let cy = 0
  const pushPoint = (x: number, y: number) => {
    current.push([x, y])
  }
  for (const cmd of path.commands || []) {
    if (cmd.type === 'M') {
      if (current.length > 2) polygons.push(current)
      current = []
      cx = cmd.x
      cy = cmd.y
      pushPoint(cx, cy)
    } else if (cmd.type === 'L') {
      cx = cmd.x
      cy = cmd.y
      pushPoint(cx, cy)
    } else if (cmd.type === 'Q') {
      const x0 = cx
      const y0 = cy
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const mt = 1 - t
        const x = mt * mt * x0 + 2 * mt * t * cmd.x1 + t * t * cmd.x
        const y = mt * mt * y0 + 2 * mt * t * cmd.y1 + t * t * cmd.y
        pushPoint(x, y)
      }
      cx = cmd.x
      cy = cmd.y
    } else if (cmd.type === 'C') {
      const x0 = cx
      const y0 = cy
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const mt = 1 - t
        const x = mt * mt * mt * x0 + 3 * mt * mt * t * cmd.x1 + 3 * mt * t * t * cmd.x2 + t * t * t * cmd.x
        const y = mt * mt * mt * y0 + 3 * mt * mt * t * cmd.y1 + 3 * mt * t * t * cmd.y2 + t * t * t * cmd.y
        pushPoint(x, y)
      }
      cx = cmd.x
      cy = cmd.y
    } else if (cmd.type === 'Z') {
      if (current.length > 2) polygons.push(current)
      current = []
    }
  }
  if (current.length > 2) polygons.push(current)
  return polygons
}

function drawText(bitmap: Bitmap, font: Font | null, text: string, x: number, baseline: number, fontSize: number, fallbackStep: number) {
  if (!text) return
  if (font) {
    try {
      const path = font.getPath(text, x, baseline, fontSize)
      const polygons = flattenPath(path)
      if (polygons.length) {
        bitmap.fillPolygons(polygons)
        return
      }
    } catch {
      /* fallback below */
    }
  }
  // Fallback when no font file is available: draw compact glyph blocks.
  let cx = x
  for (const ch of text) {
    if (/\s/.test(ch)) { cx += fallbackStep / 2; continue }
    const code = ch.codePointAt(0) ?? 0
    const w = code > 0x2e7f ? fallbackStep : Math.round(fallbackStep / 2)
    bitmap.fillRect(cx, baseline - fontSize + 2, Math.max(2, w - 2), Math.max(2, fontSize - 3), 24, 24, 27)
    bitmap.fillRect(cx + 2, baseline - fontSize + 5, Math.max(1, w - 6), 2, 255, 255, 255)
    cx += w
  }
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]!
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  const MOD = 65521
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]!) % MOD
    b = (b + a) % MOD
  }
  return ((b << 16) | a) >>> 0
}

function u32be(value: number): Uint8Array {
  return new Uint8Array([(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255])
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const body = new Uint8Array(typeBytes.length + data.length)
  body.set(typeBytes, 0)
  body.set(data, typeBytes.length)
  const chunk = new Uint8Array(4 + body.length + 4)
  chunk.set(u32be(data.length), 0)
  chunk.set(body, 4)
  chunk.set(u32be(crc32(body)), 4 + body.length)
  return chunk
}

function zlibDeflate(raw: Uint8Array): Uint8Array {
  let body: Uint8Array
  if (typeof Bun !== 'undefined' && typeof Bun.deflateSync === 'function') {
    const deflated = Bun.deflateSync(raw)
    // Bun.deflateSync emits raw DEFLATE; wrap it in a standard zlib container for PNG.
    body = deflated instanceof Uint8Array ? deflated : new Uint8Array(deflated)
  } else {
    throw new Error('deflate unavailable')
  }
  const out = new Uint8Array(2 + body.length + 4)
  out[0] = 0x78
  out[1] = 0x9c
  out.set(body, 2)
  out.set(u32be(adler32(raw)), 2 + body.length)
  return out
}

function encodePng(bitmap: Bitmap): Uint8Array {
  const rowBytes = 1 + bitmap.width * 4
  const raw = new Uint8Array(rowBytes * bitmap.height)
  for (let y = 0; y < bitmap.height; y++) {
    const src = y * bitmap.width * 4
    const dst = y * rowBytes
    raw[dst] = 0
    raw.set(bitmap.data.subarray(src, src + bitmap.width * 4), dst + 1)
  }
  const ihdr = new Uint8Array(13)
  ihdr.set(u32be(bitmap.width), 0)
  ihdr.set(u32be(bitmap.height), 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const idat = zlibDeflate(raw)
  const chunks = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', new Uint8Array()),
  ]
  const total = chunks.reduce((n, c) => n + c.length, 0)
  const png = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    png.set(chunk, offset)
    offset += chunk.length
  }
  return png
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return Buffer.from(bytes).toString('base64')
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary)
}

export async function renderPage(role: string, lines: string[], pageIndex: number, total: number): Promise<RenderedPage> {
  const font = await ensureFont()
  const bitmap = new Bitmap(IMAGE_LIMITS.width, IMAGE_LIMITS.height)
  bitmap.fillRect(0, 0, bitmap.width, bitmap.height, 255, 255, 255)
  const title = `[Role: ${String(role || 'user').toUpperCase()}] [Part ${pageIndex + 1}/${total}]`
  drawText(bitmap, font, title, IMAGE_LIMITS.margin, IMAGE_LIMITS.top + 26, 22, 12)
  bitmap.fillRect(IMAGE_LIMITS.margin, IMAGE_LIMITS.top + 35, IMAGE_LIMITS.width - IMAGE_LIMITS.margin * 2, 2, 209, 213, 219)
  let y = IMAGE_LIMITS.top + 58
  for (const line of lines) {
    drawText(bitmap, font, line, IMAGE_LIMITS.margin, y + 18, 21, 14)
    y += IMAGE_LIMITS.lineHeight
  }
  const png = encodePng(bitmap)
  const dataUrl = 'data:image/png;base64,' + bytesToBase64(png)
  return { dataUrl, bytes: dataUrlBytes(dataUrl), lines: lines.length }
}

export interface RenderedMessage {
  pages: number
  bytes: number
  images: string[]
}

export async function renderMessage(role: string, content: string): Promise<RenderedMessage> {
  const pages = paginate(content)
  const images: string[] = []
  let bytes = 0
  for (let index = 0; index < pages.length; index += 1) {
    const page = await renderPage(role, pages[index]!, index, pages.length)
    images.push(page.dataUrl)
    bytes += page.bytes
    if (images.length > IMAGE_LIMITS.maxPages) throw new Error(`图片页数超过 ${IMAGE_LIMITS.maxPages}`)
    if (bytes > IMAGE_LIMITS.maxTotalBytes) throw new Error('图片总大小超过 12 MB')
  }
  return { pages: images.length, bytes, images }
}
