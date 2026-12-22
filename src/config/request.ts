// @ts-nocheck
    const SYSTEM_PROMPT_TARGET_CHARS = 14460;
    const USER_INPUT_TARGET_CHARS = 7514;
    const FETCH_MARKER = '__unicodeFloorInterceptor_fetch_v3__';
    const CHAT_ENDPOINT = /(?:\/api\/backends\/(?:chat-completions|text-completions)\/generate|\/v1\/chat\/completions|:(?:streamG|g)enerateContent)(?:\?|$)/;
    const SYNTHETIC_TOOL_NAME = 'output_everything_here';
    const SYNTHETIC_TOOL_PROMPT = `You must submit ALL output through the ${SYNTHETIC_TOOL_NAME} tool. Call ${SYNTHETIC_TOOL_NAME} exactly once with {"content":"<your complete response>"}, placing your ENTIRE response (including any required thinking/planning blocks, narrative body, status blocks, and structural XML/HTML tags specified in the context) inside content. Do not emit any ordinary assistant text outside that tool call.`;
    const SYSTEM_PROMPT_INSERTED = Symbol('systemPromptLibraryInserted');
    // Marks the real chat-floor user turn in memory; Symbols are omitted by JSON.stringify.

export { SYSTEM_PROMPT_TARGET_CHARS, USER_INPUT_TARGET_CHARS, FETCH_MARKER, CHAT_ENDPOINT, SYNTHETIC_TOOL_NAME, SYNTHETIC_TOOL_PROMPT, SYSTEM_PROMPT_INSERTED };
