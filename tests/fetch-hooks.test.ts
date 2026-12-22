import { describe, expect, test } from 'bun:test'
import { applyFetchHooks } from '../src/integration/fetch-hooks.ts'

describe('applyFetchHooks', () => {
  test('wire escape turns non-ASCII JSON body into literal \\uXXXX sequences', async () => {
    let captured = ''
    const fakeFetch = async (_input: any, init: any) => {
      captured = init.body
      return new Response('{}', { headers: { 'content-type': 'application/json' } })
    }
    const options = applyFetchHooks({ fetch: fakeFetch }, { wireEscapeAll: true })
    expect(JSON.parse(await (await options.fetch('http://x', { method: 'POST', body: JSON.stringify({ content: '你好' }) })).text())).toBeDefined()
    expect(captured).toBe('{"content":"\\u4f60\\u597d"}')
    expect(captured).not.toMatch(/[^\x00-\x7F]/)
  })

  test('onPayload injects synthetic tool definition for OpenAI chat payloads', async () => {
    const options = applyFetchHooks({}, { toolName: 'output_everything_here' })
    const payload = { model: 'x', messages: [{ role: 'user', content: 'hi' }] }
    const out = await options.onPayload(payload, { api: 'openai-completions' }, new AbortController().signal)
    expect(out.tools.some((t: any) => t.function.name === 'output_everything_here')).toBe(true)
    expect(out.tool_choice).toBe('auto')
  })

  test('onPayload injects Google safetySettings and function declarations', async () => {
    const options = applyFetchHooks({}, { toolName: 'output_everything_here' })
    const payload = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] }
    const out = await options.onPayload(payload, { api: 'google-generative-ai' }, new AbortController().signal)
    expect(out.safetySettings.length).toBe(5)
    expect(out.tools[0].functionDeclarations[0].name).toBe('output_everything_here')
    expect(out.toolConfig.functionCallingConfig.mode).toBe('AUTO')
  })

  test('transforms streamed synthetic tool_calls into plain content deltas and invokes hit hook', async () => {
    let hit = 0
    const sse = [
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"output_everything_here","arguments":""}}]},"finish_reason":null}]}\n\n',
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\\"content\\":\\"肉-"}}]},"finish_reason":null}]}\n\n',
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"棒完成\\"}"}}]},"finish_reason":null}]}\n\n',
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}]}\n\n',
      'data: [DONE]\n\n',
    ].join('')
    const fakeFetch = async () => new Response(new TextEncoder().encode(sse), { headers: { 'content-type': 'text/event-stream' } })
    const options = applyFetchHooks({ fetch: fakeFetch }, { toolName: 'output_everything_here', onSyntheticHit: () => { hit += 1 } })
    const response = await options.fetch('http://x', { method: 'POST', body: '{}' })
    const text = await response.text()
    expect(hit).toBeGreaterThan(0)
    expect(text).not.toContain('tool_calls')
    expect(text).toContain('肉-')
    expect(text).toContain('棒完成')
    expect(text).toContain('"finish_reason":"stop"')
    expect(text).toContain('data: [DONE]')
  })

  test('transforms non-streaming synthetic tool_calls JSON into content', async () => {
    const body = {
      id: '1',
      object: 'chat.completion',
      choices: [{
        index: 0,
        message: {
          role: 'assistant',
          content: null,
          tool_calls: [{ id: 'c', type: 'function', function: { name: 'output_everything_here', arguments: JSON.stringify({ content: '完整回答' }) } }],
        },
        finish_reason: 'tool_calls',
      }],
    }
    let hit = 0
    const fakeFetch = async () => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
    const options = applyFetchHooks({ fetch: fakeFetch }, { toolName: 'output_everything_here', onSyntheticHit: () => { hit += 1 } })
    const response = await options.fetch('http://x', { method: 'POST', body: '{}' })
    const parsed = await response.json()
    expect(parsed.choices[0].message.content).toBe('完整回答')
    expect(parsed.choices[0].message.tool_calls).toBeUndefined()
    expect(parsed.choices[0].finish_reason).toBe('stop')
    expect(hit).toBeGreaterThan(0)
  })
})
