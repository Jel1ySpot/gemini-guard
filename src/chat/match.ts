// @ts-nocheck
import { sanitizeForArgonClassifiers } from '../sanitize/classifiers.ts';
import { getMsgText } from '../messages/content.ts';
import { maskNSFWTokens } from '../mask/apply.ts';
import { isTextLike } from '../messages/guards.ts';
    function textVariants(source) {
        const value = String(source ?? '');
        const result = [];
        const add = item => { if (item && !result.includes(item)) result.push(item); };
        add(value);
        add(value.trim());
        add(value.replace(/\r\n?/g, '\n'));
        if (value) {
            for (const sOpts of [{ historyOnly: true }, null]) {
                const sanitized = sanitizeForArgonClassifiers(value, false, true, sOpts);
                add(sanitized);
                add(sanitized.trim());
                add(sanitized.replace(/\r\n?/g, '\n'));
                const masked = maskNSFWTokens(sanitized);
                add(masked);
                add(masked.trim());
                add(masked.replace(/\r\n?/g, '\n'));
            }
        }
        return result;
    }

    function contentContainsText(content, source) {
        const variants = textVariants(source);
        if (!variants.length) return false;
        const has = value => variants.some(item => value.includes(item));
        if (typeof content === 'string') return has(content);
        if (!Array.isArray(content)) return false;
        return content.some(part => typeof part === 'string'
            ? has(part)
            : isTextLike(part) && has(part.text));
    }

    function matchingRequestIndices(messages, source) {
        if (!Array.isArray(messages)) return [];
        const exact = source ? messages.reduce((result, message, index) => {
            if (contentContainsText(message?.content, source)) result.push(index);
            return result;
        }, []) : [];
        if (exact.length > 0) return exact;
        // 兜底：若预设正则改写了用户输入导致未命中原串，定位包含 <latest_input> / <Master_input> / <interactive_input> 的用户轮次
        for (let i = messages.length - 1; i >= 0; i--) {
            const m = messages[i];
            if (m && m.role === 'user' && /<(?:latest_input|Master_input|interactive_input|本轮用户输入)>/i.test(getMsgText(m))) {
                return [i];
            }
        }
        return [];
    }

export { textVariants, contentContainsText, matchingRequestIndices };
