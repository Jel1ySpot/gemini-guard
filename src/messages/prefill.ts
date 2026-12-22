// @ts-nocheck
import { isProtectedToolOrSignatureMessage } from './history.ts';
import { mergeAdjacentUserContent } from './merge.ts';
    function convergeTrailingPrefillTurn(messages) {
        if (!Array.isArray(messages) || messages.length === 0) return messages;
        const last = messages[messages.length - 1];
        if (!last || typeof last !== 'object') return messages;
        const role = typeof last.role === 'string' ? last.role.toLowerCase() : '';
        if (role === 'assistant' && !isProtectedToolOrSignatureMessage(last)) {
            const converted = Object.assign({}, last, { role: 'user' });
            const prev = messages.length >= 2 ? messages[messages.length - 2] : null;
            if (
                prev &&
                String(prev.role || '').toLowerCase() === 'user' &&
                !converted.name &&
                !converted.tool_calls &&
                !converted.tool_call_id &&
                !prev.name &&
                !prev.tool_calls &&
                !prev.tool_call_id &&
                !isProtectedToolOrSignatureMessage(prev)
            ) {
                if (typeof converted.content === 'string' && !converted.content.trim()) {
                    messages.pop();
                } else {
                    messages[messages.length - 2] = Object.assign({}, prev, {
                        content: mergeAdjacentUserContent(prev.content, converted.content),
                    });
                    messages.pop();
                }
            } else {
                messages[messages.length - 1] = converted;
            }
        }
        return messages;
    }

export { convergeTrailingPrefillTurn };
