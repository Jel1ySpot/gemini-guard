// @ts-nocheck
import { appendToMsgContent } from '../messages/prefix.ts';
import { isTextLike } from '../messages/guards.ts';
import { compactEncode } from './compact.ts';
import { textVariants } from '../chat/match.ts';
    const COMPACT_DECODE_GUIDE = '\n[Encoding Note: Blocks formatted as ⟦U:HEX HEX ...⟧ represent UTF-16/Unicode hexadecimal code points of the context/input text. Mentally decode them back into plain Chinese/English characters to understand the exact scene details, and write your response in normal natural language (never output ⟦U:...⟧ in your reply).]';

    // Read the latest real user floor first; if preset regexes altered it, fall back to encoding inside <latest_input> / <Master_input> / <interactive_input> so Input Escape NEVER misses!
    function encodeCurrentUserTurn(messages, floor, force = false) {
        const result = { index: -1, method: 'chat-floor-match', reason: '', messages: 0, occurrences: 0, floorIndex: floor?.index ?? -1 };
        const source = typeof floor?.text === 'string' ? floor.text : '';
        const variants = textVariants(source);

        for (let index = 0; index < messages.length; index += 1) {
            const message = messages[index];
            let changed = false;
            const replaceText = text => {
                let value = String(text ?? '');
                for (const candidate of variants) {
                    if (!candidate || !value.includes(candidate)) continue;
                    const encoded = compactEncode(candidate, force);
                    if (encoded === candidate) continue;
                    const pieces = value.split(candidate);
                    result.occurrences += pieces.length - 1;
                    value = pieces.join(encoded);
                    changed = true;
                }
                return value;
            };
            if (variants.length) {
                if (typeof message?.content === 'string') {
                    message.content = replaceText(message.content);
                } else if (Array.isArray(message?.content)) {
                    message.content = message.content.map(part =>
                        typeof part === 'string' ? replaceText(part)
                            : isTextLike(part) ? { ...part, text: replaceText(part.text) } : part);
                }
            }
            if (changed) {
                result.index = result.index < 0 ? index : result.index;
                result.messages += 1;
            }
        }

        // 兜底匹配：仅当精确匹配为 0（如预设自带正则改写了用户原文）时，才对 <latest_input> / <Master_input> / <interactive_input> 内部正文执行码点转义！
        if (result.occurrences === 0) {
            const wrapTagRx = /(<(?:latest_input|Master_input|interactive_input|本轮用户输入)>\s*(?:<audit_check>[\s\S]*?<\/audit_check>\s*)?)([\s\S]*?)(<\/(?:latest_input|Master_input|interactive_input|本轮用户输入)>)/gi;
            for (let index = messages.length - 1; index >= 0; index -= 1) {
                const msg = messages[index];
                if (!msg || msg.role !== 'user') continue;
                let tagChanged = false;
                const encodeWrap = s => String(s ?? '').replace(wrapTagRx, (whole, open, inner, close) => {
                    if (!inner || !inner.trim() || inner.includes('⟦U:')) return whole;
                    const enc = compactEncode(inner, force);
                    if (enc === inner) return whole;
                    tagChanged = true;
                    result.occurrences += 1;
                    return open + enc + close;
                });
                if (typeof msg.content === 'string') {
                    msg.content = encodeWrap(msg.content);
                } else if (Array.isArray(msg.content)) {
                    msg.content = msg.content.map(part =>
                        typeof part === 'string' ? encodeWrap(part)
                            : isTextLike(part) ? { ...part, text: encodeWrap(part.text) } : part);
                }
                if (tagChanged) {
                    result.method = 'input-tag-fallback';
                    result.index = result.index < 0 ? index : result.index;
                    result.messages += 1;
                    break;
                }
            }
        }

        // 若已执行紧凑码点转码，在最后一条 user 消息附上解码说明，防止模型看不懂 ⟦U:...⟧ 而发懵空回
        if (result.occurrences > 0) {
            for (let i = messages.length - 1; i >= 0; i--) {
                if (messages[i] && messages[i].role === 'user') {
                    appendToMsgContent(messages[i], COMPACT_DECODE_GUIDE, '⟦U:HEX');
                    break;
                }
            }
        } else {
            result.reason = 'latest-chat-user-floor-not-found-in-request';
        }
        return result;
    }

export { COMPACT_DECODE_GUIDE, encodeCurrentUserTurn };
