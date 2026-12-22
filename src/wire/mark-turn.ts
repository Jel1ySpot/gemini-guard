// @ts-nocheck
import { isTextLike } from '../messages/guards.ts';
import { markTextForJsonWireEscape } from './escape.ts';
import { textVariants } from '../chat/match.ts';
    function markCurrentUserTurnForWireEscape(messages, floor) {
        const result = { index: -1, method: 'json-wire-escape', reason: '', messages: 0, occurrences: 0, floorIndex: floor?.index ?? -1 };
        const source = typeof floor?.text === 'string' ? floor.text : '';
        const variants = textVariants(source);
        if (variants.length) {
            for (let index = 0; index < messages.length; index += 1) {
                const message = messages[index];
                let changed = false;
                const replaceText = text => {
                    let value = String(text ?? '');
                    for (const candidate of variants) {
                        if (!candidate || !value.includes(candidate)) continue;
                        const marked = markTextForJsonWireEscape(candidate);
                        if (marked === candidate) continue;
                        const pieces = value.split(candidate);
                        result.occurrences += pieces.length - 1;
                        value = pieces.join(marked);
                        changed = true;
                    }
                    return value;
                };
                if (typeof message?.content === 'string') {
                    message.content = replaceText(message.content);
                } else if (Array.isArray(message?.content)) {
                    message.content = message.content.map(part =>
                        typeof part === 'string' ? replaceText(part)
                            : isTextLike(part) ? { ...part, text: replaceText(part.text) } : part);
                }
                if (changed) {
                    result.index = result.index < 0 ? index : result.index;
                    result.messages += 1;
                }
            }
        }
        // 同时兜底包裹 <latest_input> / <本轮用户输入> 块（仅作用于字符串或文本 part，绝不触碰多模态图片附件）
        const wrapInputTags = text => String(text ?? '').replace(
            /(<(?:latest_input|Master_input|interactive_input|本轮用户输入)>\s*(?:<audit_check>[\s\S]*?<\/audit_check>\s*)?)([\s\S]*?)(<\/(?:latest_input|Master_input|interactive_input|本轮用户输入)>)/g,
            (_, open, inner, close) => open + markTextForJsonWireEscape(inner) + close
        );
        for (let index = messages.length - 1; index >= 0; index -= 1) {
            const msg = messages[index];
            if (!msg || msg.role !== 'user') continue;
            if (typeof msg.content === 'string') {
                const next = wrapInputTags(msg.content);
                if (next !== msg.content) { msg.content = next; result.messages += 1; }
            } else if (Array.isArray(msg.content)) {
                let touched = false;
                msg.content = msg.content.map(part => {
                    if (typeof part === 'string') {
                        const next = wrapInputTags(part);
                        if (next !== part) touched = true;
                        return next;
                    }
                    if (isTextLike(part)) {
                        const next = wrapInputTags(part.text);
                        if (next !== part.text) { touched = true; return { ...part, text: next }; }
                    }
                    return part;
                });
                if (touched) result.messages += 1;
            }
        }
        if (!result.occurrences && !result.messages) result.reason = 'latest-chat-user-floor-not-found-in-request';
        return result;
    }

export { markCurrentUserTurnForWireEscape };
