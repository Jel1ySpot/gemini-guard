// @ts-nocheck
import { isTextLike } from './guards.ts';
    function transformTextParts(content, transform) {
        if (typeof content === 'string') return transform(content);
        if (!Array.isArray(content)) return content;
        return content.map(part => isTextLike(part) ? { ...part, text: transform(part.text) } : part);
    }

    function normalizedMessageText(content) {
        if (typeof content === 'string') return content.replace(/\r\n?/g, '\n');
        if (!Array.isArray(content)) return '';
        return content.map(part => {
            if (typeof part === 'string') return part;
            if (isTextLike(part)) return part.text;
            if (part && typeof part.content === 'string') return part.content;
            return '';
        }).join('').replace(/\r\n?/g, '\n');
    }

    function normalizedMessageRole(message) {
        const role = String(message?.role || '').toLowerCase();
        if (role === 'assistant' || role === 'model' || role === 'char') return 'assistant';
        if (role === 'user') return 'user';
        if (role === 'system') return 'system';
        if (typeof message?.is_user === 'boolean') return message.is_user ? 'user' : 'assistant';
        return role;
    }
    function asText(value) {
        if (typeof value === 'string') return value;
        if (Array.isArray(value)) return value.map(item => typeof item === 'string' ? item : item?.text ?? item?.content ?? '').join('');
        if (value && typeof value === 'object') return String(value.text ?? value.content ?? '');
        return value == null ? '' : String(value);
    }

export { transformTextParts, normalizedMessageText, normalizedMessageRole, asText };
