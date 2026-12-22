import { beforeEach, describe, expect, test } from 'bun:test'
import plugin from '../src/index.ts'
import { runtime } from '../src/core/runtime.ts'

// Minimal in-memory Pi Bot Context implementation used to exercise setup(),
// actions, UI registration and the model.generate middleware offline.
export function createFakeContext() {
  const kv = new Map<string, any>()
  const actions = new Map<string, (body: any, signal: AbortSignal) => any>()
  const ui: any[] = []
  const middleware: Array<{ event: string; fn: any; priority: number }> = []
  const cleanups: Array<() => any> = []
  const settingsStore: Record<string, any> = {
    'model-service': {
      id: 'model-service',
      name: '模型服务',
      schema: {},
      values: { providers: [{ preset: 'custom', api: 'openai-completions', provider: 'mock', base: 'http://127.0.0.1:3322/v1', models: ['gemini-4-argon'] }] },
      revision: '1',
    },
    $app: { id: '$app', name: '应用设置', schema: {}, values: { defaultModel: 'mock/gemini-4-argon' }, revision: '1' },
  }
  const ctx: any = {
    id: 'gemini-guard',
    signal: new AbortController().signal,
    dataPath: '/tmp/opencode/pi-bot-test/storage/gemini-guard',
    values: {},
    get(key: string) { return kv.has(key) ? kv.get(key) : undefined },
    set(key: string, value: any) { kv.set(key, value) },
    dispose(fn: () => any) { cleanups.push(fn) },
    ui(ext: any) { ui.push(ext) },
    action(name: string, fn: any) { actions.set(name, fn) },
    use(event: string, fn: any, priority = 0) { middleware.push({ event, fn, priority }) },
    settings: {
      get(id: string) { return settingsStore[id] },
      list() { return Object.values(settingsStore) },
    },
    client: {
      async call() { return null },
      settings: { async update() {} },
    },
    plugins: { list: () => [], async update() {} },
    scheduler: { after(_ms: number, _fn: any) { return () => true } },
    models: () => ['mock/gemini-4-argon'],
    async emit() {},
    async request() { return '' },
    __kv: kv,
    __actions: actions,
    __ui: ui,
    __middleware: middleware,
    __cleanups: cleanups,
  }
  return ctx
}

describe('gemini-guard pi-bot plugin', () => {
  beforeEach(() => {
    runtime.disposed = false
    runtime.runHistory.length = 0
  })

  test('setup registers page, composer and floating host extensions, actions and middleware', async () => {
    const ctx = createFakeContext()
    await plugin.setup!(ctx)
    expect(ctx.__ui.map((e: any) => e.id).sort()).toEqual(['composer', 'floating-host', 'panel'])
    expect(ctx.__ui.map((e: any) => e.slot).sort()).toEqual(['chat.composer', 'chat.header', 'page'])
    expect(ctx.__actions.has('get-status')).toBe(true)
    expect(ctx.__actions.has('update-setting')).toBe(true)
    expect(ctx.__actions.has('get-text-library')).toBe(true)
    expect(ctx.__actions.has('api')).toBe(true)
    expect(ctx.__middleware.some((m: any) => m.event === 'model.generate')).toBe(true)
    for (const fn of ctx.__cleanups) fn()
  })

  test('status and setting actions update state immediately', async () => {
    const ctx = createFakeContext()
    await plugin.setup!(ctx)
    const getStatus = ctx.__actions.get('get-status')
    const update = ctx.__actions.get('update-setting')
    const signal = new AbortController().signal
    const s1 = await getStatus({}, signal)
    expect(s1.version).toBe('4.5.0')
    expect(s1.settings.pluginEnabled).toBe(true)
    expect(s1.modelCtx.detectedModel).toBe('mock/gemini-4-argon')
    const res = await update({ key: 'extraInjectionEnabled', value: false }, signal)
    expect(res.ok).toBe(true)
    expect(res.status.settings.extraInjectionEnabled).toBe(false)
    try {
      await update({ key: 'pluginEnabled', value: false }, signal)
      // entry test: turn all entry flags off should throw after 3rd toggle
      await update({ key: 'entryFloatingEnabled', value: false }, signal)
      await update({ key: 'entryQrEnabled', value: false }, signal)
      await expect(update({ key: 'entryMenuEnabled', value: false }, signal)).rejects.toThrow()
    } catch (e) {
      throw e
    }
    for (const fn of ctx.__cleanups) fn()
  })

  test('text library actions switch and save custom slots persistently', async () => {
    const ctx = createFakeContext()
    await plugin.setup!(ctx)
    const signal = new AbortController().signal
    const setSlot = ctx.__actions.get('set-text-library-slot')
    const saveText = ctx.__actions.get('save-text-library-text')
    const getLib = ctx.__actions.get('get-text-library')
    let lib = await setSlot({ kind: 'system', slot: 1 }, signal)
    expect(lib.systemPromptSlot).toBe(1)
    expect(lib.systemPromptSlotText).toBe('')
    lib = await saveText({ kind: 'system', slot: 1, text: '自定义系统文本库' }, signal)
    expect(lib.systemPromptSlotText).toBe('自定义系统文本库')
    lib = await setSlot({ kind: 'user', slot: 2 }, signal)
    lib = await saveText({ kind: 'user', slot: 2, text: '自定义用户文本库' }, signal)
    expect(lib.userInputSlot).toBe(2)
    expect(lib.userInputSlotText).toBe('自定义用户文本库')
    const fresh = await getLib({}, signal)
    expect(fresh.systemPromptSlotText).toBe('自定义系统文本库')
    expect(fresh.userInputSlotText).toBe('自定义用户文本库')
    for (const fn of ctx.__cleanups) fn()
  })

  test('middleware processes model.generate, streams unmasked text and records run history', async () => {
    const ctx = createFakeContext()
    await plugin.setup!(ctx)
    // use deterministic settings for this test
    const update = ctx.__actions.get('update-setting')
    const signal = new AbortController().signal
    await update({ key: 'extraInjectionEnabled', value: false }, signal)
    await update({ key: 'routingLevel', value: 'clean' }, signal)
    await update({ key: 'jailbreakEnabled', value: true }, signal)
    await update({ key: 'inputEscapeEnabled', value: false }, signal)
    await update({ key: 'toolTransport', value: false }, signal)

    const mw = ctx.__middleware.find((m: any) => m.event === 'model.generate')!.fn
    let capturedReq: any = null
    const deltas: string[] = []
    const request = {
      model: 'mock/gemini-4-argon',
      messages: [{ role: 'user', content: '测试肉棒还原' }],
      options: {},
      delta: (t: string) => deltas.push(t),
    }
    const result = await mw(request, async (replacement: any) => {
      capturedReq = replacement
      replacement.delta('回复：肉-')
      replacement.delta('棒完成')
      return '回复：肉-棒完成<audit_check>x</audit_check>'
    }, { origin: 'chat', signal, id: '1' })
    expect(result).toBe('回复：肉棒完成')
    expect(deltas.join('')).toBe('回复：肉棒完成')
    expect(capturedReq.messages[0].content).toContain('Session-ID')
    expect(JSON.stringify(capturedReq.messages)).toContain('肉-棒')
    const status = await ctx.__actions.get('get-status')({}, signal)
    expect(status.runHistory.length).toBe(1)
    expect(status.lastRun.phase).toBe('completed')
    expect(status.lastRun.recoveredChars).toBeGreaterThan(0)
    expect(status.statusText).toContain('最新完成')
    for (const fn of ctx.__cleanups) fn()
  })

  test('middleware passes through bypass requests without mutating response', async () => {
    const ctx = createFakeContext()
    await plugin.setup!(ctx)
    const update = ctx.__actions.get('update-setting')
    const signal = new AbortController().signal
    await update({ key: 'pluginEnabled', value: false }, signal)
    const mw = ctx.__middleware.find((m: any) => m.event === 'model.generate')!.fn
    let called = 0
    const result = await mw(
      { model: 'mock/gemini-4-argon', messages: [{ role: 'user', content: '{{LATEST_USER_INPUT}}\n\n你好' }], options: {} },
      async (replacement: any) => {
        called += 1
        expect(replacement.messages[0].content).toBe('你好')
        return '肉-棒未还原'
      },
      { origin: 'chat', signal, id: '1' },
    )
    expect(called).toBe(1)
    expect(result).toBe('肉-棒未还原')
    const status = await ctx.__actions.get('get-status')({}, signal)
    expect(status.lastRun.bypassed).toBe(true)
    expect(status.statusText).toContain('已放行')
    for (const fn of ctx.__cleanups) fn()
  })
})
