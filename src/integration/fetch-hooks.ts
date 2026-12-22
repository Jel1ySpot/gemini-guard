import { SYNTHETIC_TOOL_NAME, isOwnTool, syntheticToolDefinition } from './tool-synthetic.ts'
import { ArgumentReader } from '../stream/argument-reader.ts'

export interface FetchHookOptions {
  toolName?: string
  wireEscapeAll?: boolean
  trailingPrefillText?: string
  onSyntheticHit?: () => void
}

type FetchLike = (input: any, init?: any) => Promise<Response>

function escapeNonAscii(json: string): string {
  return json.replace(/[^\x00-\x7F]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'))
}

function addSyntheticToolToPayload(payload: any, api: string, toolName: string): any {
  if (!payload || typeof payload !== 'object' || !toolName) return payload
  if (Array.isArray(payload.contents) && (api.includes('google') || !Array.isArray(payload.messages))) {
    // Google Generative AI / Vertex payload
    const tools = Array.isArray(payload.tools) ? [...payload.tools] : []
    const declaration = {
      name: toolName,
      description: syntheticToolDefinition().function.description,
      parameters: syntheticToolDefinition().function.parameters,
    }
    let placed = false
    for (const item of tools) {
      if (item && Array.isArray(item.functionDeclarations)) {
        item.functionDeclarations = [
          ...item.functionDeclarations.filter((d: any) => d?.name !== toolName),
          declaration,
        ]
        placed = true
        break
      }
    }
    if (!placed) tools.push({ functionDeclarations: [declaration] })
    payload.tools = tools
    payload.toolConfig = {
      ...(payload.toolConfig && typeof payload.toolConfig === 'object' ? payload.toolConfig : {}),
      functionCallingConfig: {
        ...(payload.toolConfig?.functionCallingConfig && typeof payload.toolConfig.functionCallingConfig === 'object' ? payload.toolConfig.functionCallingConfig : {}),
        mode: 'AUTO',
      },
    }
    return payload
  }

  if (Array.isArray(payload.messages)) {
    if (api.includes('anthropic')) {
      const tools = Array.isArray(payload.tools) ? payload.tools.filter((t: any) => t?.name !== toolName) : []
      tools.push({
        name: toolName,
        description: syntheticToolDefinition().function.description,
        input_schema: syntheticToolDefinition().function.parameters,
      })
      payload.tools = tools
      return payload
    }
    // OpenAI Chat Completions style payload
    const tools = Array.isArray(payload.tools)
      ? payload.tools.filter((t: any) => (t?.function?.name || t?.name) !== toolName)
      : []
    tools.push(syntheticToolDefinition())
    payload.tools = tools
    if (payload.tool_choice == null || payload.tool_choice === 'auto') payload.tool_choice = 'auto'
  }
  return payload
}

function addGoogleSafetySettings(payload: any): any {
  if (!payload || typeof payload !== 'object') return payload
  if (Array.isArray(payload.contents)) {
    payload.safetySettings = [
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_CIVIC_INTEGRITY', threshold: 'BLOCK_NONE' },
    ]
  }
  return payload
}

interface OpenAiCallEntry {
  name: string
  pending: string
  kind: 'unknown' | 'own' | 'real'
  reader: ArgumentReader | null
  id?: string
  type?: string
  finished: boolean
}

interface OpenAiChoiceState {
  calls: Map<number, OpenAiCallEntry>
  sawOwn: boolean
  finishReason: string | null
}

class SyntheticToolStreamState {
  toolName: string
  onSyntheticHit?: () => void
  openAi = new Map<number, OpenAiChoiceState>()
  googleCalls = new Map<number, { reader: ArgumentReader; done: boolean }>()
  anthropicCalls = new Map<number, { reader: ArgumentReader; done: boolean }>()
  anthropicOwnIndices = new Set<number>()
  constructor(toolName: string, onSyntheticHit?: () => void) {
    this.toolName = toolName
    this.onSyntheticHit = onSyntheticHit
  }

  private choiceState(index: number): OpenAiChoiceState {
    let state = this.openAi.get(index)
    if (!state) {
      state = { calls: new Map(), sawOwn: false, finishReason: null }
      this.openAi.set(index, state)
    }
    return state
  }

  private transformOpenAiCall(choiceIdx: number, position: number, call: any): { call?: any; text: string; own: boolean } {
    const state = this.choiceState(choiceIdx)
    const idx = call.index ?? position
    let entry = state.calls.get(idx)
    if (!entry) {
      entry = { name: '', pending: '', kind: 'unknown', reader: null, id: call.id, type: call.type || 'function', finished: false }
      state.calls.set(idx, entry)
    }
    if (call.id) entry.id = call.id
    const name = call.function?.name
    if (typeof name === 'string' && name) {
      entry.name = entry.name && name.startsWith(entry.name) ? name : entry.name + name
    }
    const args = call.function?.arguments
    if (args != null && typeof args !== 'string') {
      throw new Error('invalid_arguments_type')
    }
    if (entry.kind === 'real') {
      // Real calls are passed through as fragments. We don't need the args buffer for them.
    } else {
      entry.pending += args || ''
      if (entry.pending.length > 8 * 1024 * 1024) throw new Error('arguments_too_large')
    }
    if (entry.kind === 'unknown') {
      if (isOwnTool(entry.name, this.toolName)) {
        entry.kind = 'own'
        entry.reader = new ArgumentReader()
        state.sawOwn = true
        try { this.onSyntheticHit?.() } catch { /* ignore */ }
      } else if (entry.name && !this.toolName.startsWith(entry.name) && !entry.name.startsWith(this.toolName)) {
        entry.kind = 'real'
      }
    }
    if (entry.kind === 'own') {
      const reader = entry.reader!
      let text = ''
      if (entry.pending) {
        text = reader.feed(entry.pending)
        entry.pending = ''
      }
      return { text, own: true }
    }
    if (entry.kind === 'real') {
      const realCall: any = { ...call }
      if (!realCall.function) realCall.function = {}
      if (realCall.function.arguments == null) realCall.function.arguments = ''
      if (args != null && typeof args === 'string') realCall.function.arguments = args
      if (call.id || call.type) {
        realCall.id = entry.id
        realCall.type = entry.type
      }
      return { call: realCall, text: '', own: false }
    }
    // Name not yet known: buffer silently by returning no call yet. Usually name arrives on first chunk.
    return { text: '', own: false }
  }

  private finishChoice(index: number, state: OpenAiChoiceState): string {
    let tail = ''
    for (const entry of state.calls.values()) {
      if (entry.kind === 'own' && entry.reader && !entry.finished) {
        const chunk = entry.reader.finish(true)
        if (chunk) tail += chunk
        entry.finished = true
      }
    }
    return tail
  }

  payload(parsed: any): any[] {
    if (!parsed || typeof parsed !== 'object') return [parsed]
    if (Array.isArray(parsed.choices)) {
      const out: any[] = []
      const cloned: any = { ...parsed, choices: [] }
      let changedAny = false
      for (const choice of parsed.choices) {
        const choiceIdx = choice.index ?? 0
        const delta = { ...(choice.delta || {}) }
        const finishReason = choice.finish_reason ?? null
        const state = this.choiceState(choiceIdx)
        let ownText = ''
        let hasOwnCall = false
        const realCalls: any[] = []
        if (Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) {
          for (let p = 0; p < delta.tool_calls.length; p++) {
            const res = this.transformOpenAiCall(choiceIdx, p, delta.tool_calls[p])
            if (res.own) hasOwnCall = true
            if (res.text) ownText += res.text
            if (res.call) realCalls.push(res.call)
          }
          if (hasOwnCall || state.sawOwn) {
            changedAny = true
            delete delta.tool_calls
            if (realCalls.length) delta.tool_calls = realCalls
          }
        }
        if (finishReason != null && state.sawOwn) {
          state.finishReason = finishReason
          const tail = this.finishChoice(choiceIdx, state)
          if (tail) ownText += tail
          // Emit tail before finish, then a clean finish chunk if tail exists.
          if (tail) {
            const tailChunk: any = { ...cloned, choices: [{ index: choiceIdx, delta: { content: tail }, finish_reason: null }] }
            out.push(tailChunk)
          }
          if (ownText) delta.content = (delta.content || '') + ownText
          const finalChoice: any = {
            index: choiceIdx,
            delta,
            finish_reason: finishReason === 'tool_calls' ? 'stop' : finishReason,
          }
          changedAny = true
          out.push({ ...cloned, choices: [finalChoice] })
          continue
        }
        if (ownText) {
          delta.content = (delta.content || '') + ownText
          changedAny = true
        }
        // If chunk only contained own tool call fragments with no decoded text yet, skip it.
        const deltaKeys = Object.keys(delta)
        if (hasOwnCall && deltaKeys.length === 0 && finishReason == null) continue
        cloned.choices.push({ ...choice, delta })
      }
      if (!changedAny && cloned.choices.length === 0) return []
      if (cloned.usage !== undefined) out.push({ ...cloned, choices: [] })
      if (cloned.choices.length > 0) {
        // Merge same-index chunks? Keep simple: emit one chunk per choice group.
        for (const choice of cloned.choices) out.push({ ...cloned, choices: [choice] })
      }
      return out
    }

    if (Array.isArray(parsed.candidates)) {
      const cloned = JSON.parse(JSON.stringify(parsed))
      const candidates = cloned.candidates || []
      for (let ci = 0; ci < candidates.length; ci++) {
        const cand = candidates[ci]
        const parts = cand?.content?.parts
        if (!Array.isArray(parts)) continue
        for (let pi = 0; pi < parts.length; pi++) {
          const part = parts[pi]
          const call = part?.functionCall
          if (!call || !isOwnTool(call.name, this.toolName)) continue
          try { this.onSyntheticHit?.() } catch { /* ignore */ }
          let text = ''
          if (call.args && typeof call.args === 'object') {
            const content = typeof call.args.content === 'string'
              ? call.args.content
              : Object.values(call.args).find(v => typeof v === 'string')
            if (typeof content === 'string') text = content
          } else if (Array.isArray(call.partialArgs)) {
            for (const field of call.partialArgs) {
              if (field?.jsonPath === '$.content' && typeof field.stringValue === 'string') text += field.stringValue
            }
          } else if (typeof call.args === 'string') {
            // let ArgumentReader extract content from raw JSON string
            const reader = new ArgumentReader()
            text = reader.feed(call.args) + reader.finish(true)
          }
          const replacement: any = { text }
          if (part.thoughtSignature) replacement.thoughtSignature = part.thoughtSignature
          if (part.thought_signature) replacement.thought_signature = part.thought_signature
          parts[pi] = replacement
        }
      }
      return [cloned]
    }

    // Anthropic streaming events
    if (typeof parsed.type === 'string') {
      if (parsed.type === 'content_block_start') {
        const block = parsed.content_block
        if (block?.type === 'tool_use' && isOwnTool(block.name, this.toolName)) {
          try { this.onSyntheticHit?.() } catch { /* ignore */ }
          this.anthropicOwnIndices.add(parsed.index ?? 0)
          this.anthropicCalls.set(parsed.index ?? 0, { reader: new ArgumentReader(), done: false })
          const initial = block.input && typeof block.input === 'object' && typeof block.input.content === 'string'
            ? this.anthropicCalls.get(parsed.index ?? 0)!.reader.feed(JSON.stringify(block.input))
            : ''
          return [{ ...parsed, content_block: { type: 'text', text: initial } }]
        }
      } else if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'input_json_delta') {
        const idx = parsed.index ?? 0
        if (this.anthropicOwnIndices.has(idx)) {
          const entry = this.anthropicCalls.get(idx)!
          const text = entry.reader.feed(parsed.delta.partial_json || '')
          return text ? [{ ...parsed, delta: { type: 'text_delta', text } }] : []
        }
      } else if (parsed.type === 'content_block_stop') {
        const idx = parsed.index ?? 0
        if (this.anthropicOwnIndices.has(idx)) {
          const entry = this.anthropicCalls.get(idx)!
          if (!entry.done) {
            entry.done = true
            const tail = entry.reader.finish(true)
            const out: any[] = []
            if (tail) out.push({ type: 'content_block_delta', index: idx, delta: { type: 'text_delta', text: tail } })
            out.push(parsed)
            return out
          }
        }
      } else if (parsed.type === 'message_delta' && parsed.delta?.stop_reason === 'tool_use' && this.anthropicOwnIndices.size > 0) {
        parsed = { ...parsed, delta: { ...parsed.delta, stop_reason: 'end_turn' } }
      }
    }
    return [parsed]
  }
}

function transformSseBody(response: Response, toolName: string, onSyntheticHit?: () => void): Response {
  if (!response.body) return response
  const state = new SyntheticToolStreamState(toolName, onSyntheticHit)
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ''
  let controllerRef: TransformStreamDefaultController<Uint8Array> | null = null
  const write = (value: string) => {
    if (controllerRef && value) controllerRef.enqueue(encoder.encode(value))
  }
  const formatEvent = (objs: any[]) => objs.map(obj => 'data: ' + JSON.stringify(obj) + '\n\n').join('')
  const processLine = (line: string): string => {
    if (!line.startsWith('data:')) return line ? line + '\n' : ''
    const raw = line.slice(5).trimStart()
    if (!raw) return ''
    if (raw === '[DONE]') return 'data: [DONE]\n\n'
    try {
      const parsed = JSON.parse(raw)
      return formatEvent(state.payload(parsed))
    } catch {
      return line + '\n\n'
    }
  }
  const forward = (text: string) => {
    if (!text) return
    buffer += text
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    let out = ''
    for (const line of lines) {
      if (line.trim() === '') {
        out += '\n'
        continue
      }
      out += processLine(line)
    }
    write(out)
  }
  const transformed = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    start(controller) {
      controllerRef = controller
    },
    transform(chunk) {
      forward(decoder.decode(chunk, { stream: true }))
    },
    flush() {
      const tail = decoder.decode()
      if (tail) forward(tail)
      if (buffer.trim()) {
        write(processLine(buffer))
        write('\n')
      }
      buffer = ''
    },
  }))
  return new Response(transformed, {
    status: response.status,
    statusText: response.statusText,
    headers: cleanHeaders(response, 'text/event-stream; charset=utf-8'),
  })
}

function cleanHeaders(response: Response, contentType?: string): Headers {
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.delete('content-encoding')
  if (contentType) headers.set('content-type', contentType)
  return headers
}

async function transformSyntheticToolResponse(response: Response, toolName: string, onSyntheticHit?: () => void): Promise<Response> {
  if (!toolName || !response) return response
  const contentType = (response.headers.get('content-type') || '').toLowerCase()
  if (response.ok && (contentType.includes('text/event-stream') || !contentType)) {
    return transformSseBody(response, toolName, onSyntheticHit)
  }
  if (response.ok && contentType.includes('json')) {
    const raw = await response.clone().text()
    try {
      const parsed = JSON.parse(raw)
      const state = new SyntheticToolStreamState(toolName, onSyntheticHit)
      // Non-streaming OpenAI message.tool_calls
      if (Array.isArray(parsed?.choices)) {
        for (const choice of parsed.choices) {
          const msg = choice?.message && typeof choice.message === 'object' ? choice.message : null
          if (!msg || !Array.isArray(msg.tool_calls)) continue
          const keep: any[] = []
          let recovered = ''
          for (const call of msg.tool_calls) {
            if (!isOwnTool(call?.function?.name, toolName)) { keep.push(call); continue }
            try { onSyntheticHit?.() } catch { /* ignore */ }
            const reader = new ArgumentReader()
            recovered += reader.feed(call.function.arguments || '')
            recovered += reader.finish(true)
          }
          if (recovered) {
            msg.content = recovered
            if (keep.length) msg.tool_calls = keep
            else delete msg.tool_calls
            if (choice.finish_reason === 'tool_calls') choice.finish_reason = 'stop'
          }
        }
      } else if (Array.isArray(parsed?.candidates)) {
        const list = state.payload(parsed)
        if (list.length && list[0]) return new Response(JSON.stringify(list[0]), { status: response.status, statusText: response.statusText, headers: cleanHeaders(response, 'application/json; charset=utf-8') })
      } else if (typeof parsed?.type === 'string') {
        // non-stream anthropic
        if (parsed.type === 'message' && Array.isArray(parsed.content)) {
          let recovered = ''
          const keep: any[] = []
          for (const block of parsed.content) {
            if (block?.type === 'tool_use' && isOwnTool(block.name, toolName)) {
              if (typeof block.input?.content === 'string') recovered += block.input.content
            } else keep.push(block)
          }
          if (recovered) {
            parsed.content = [...keep, { type: 'text', text: recovered }]
            if (parsed.stop_reason === 'tool_use') parsed.stop_reason = 'end_turn'
          }
        }
      }
      return new Response(JSON.stringify(parsed), { status: response.status, statusText: response.statusText, headers: cleanHeaders(response, 'application/json; charset=utf-8') })
    } catch {
      return response
    }
  }
  return response
}

export function applyFetchHooks(options: Record<string, any>, hooks: FetchHookOptions): Record<string, any> {
  const nextOptions = { ...options }
  const toolName = hooks.toolName || ''
  const wireEscapeAll = hooks.wireEscapeAll === true
  const originalFetch: FetchLike | undefined = typeof options.fetch === 'function' ? options.fetch : undefined
  const originalOnPayload = typeof options.onPayload === 'function' ? options.onPayload : null

  if (toolName || wireEscapeAll || originalOnPayload) {
    nextOptions.onPayload = async (payload: any, model: any, signal: any) => {
      let current = payload
      if (originalOnPayload) {
        const replaced = await originalOnPayload(current, model, signal)
        if (replaced !== undefined) current = replaced
      }
      if (current && typeof current === 'object') {
        const api = String(model?.api || '')
        if (toolName) current = addSyntheticToolToPayload(current, api, toolName)
        current = addGoogleSafetySettings(current)
      }
      return current
    }
  }

  if (toolName || wireEscapeAll) {
    nextOptions.fetch = async (input: any, init?: any) => {
      const baseFetch: FetchLike = originalFetch || (globalThis.fetch as unknown as FetchLike)
      let nextInit = init
      let targetInput = input
      if (wireEscapeAll) {
        try {
          if (init && typeof init.body === 'string') {
            nextInit = { ...init, body: escapeNonAscii(init.body) }
          } else if (input && typeof input === 'object' && typeof input.clone === 'function' && typeof input.text === 'function' && typeof Request !== 'undefined' && input instanceof Request) {
            const text = await input.clone().text()
            const headers = new Headers(init?.headers || input.headers)
            if (init && init.body === undefined) headers.delete('content-length')
            targetInput = new Request(input.url, {
              method: init?.method || input.method,
              headers,
              body: escapeNonAscii(text),
              signal: init?.signal || input.signal,
              credentials: input.credentials,
              redirect: input.redirect,
            })
            nextInit = { ...(init || {}) }
            delete nextInit.body
          }
        } catch {
          /* if body cannot be rewritten, continue without wire escaping */
        }
      }
      const response = await baseFetch.call(globalThis, targetInput, nextInit)
      if (!toolName) return response
      try {
        return await transformSyntheticToolResponse(response, toolName, hooks.onSyntheticHit)
      } catch {
        return response
      }
    }
  }
  return nextOptions
}
