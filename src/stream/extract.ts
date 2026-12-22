// @ts-nocheck
    function stripFence(value) {
        const text = String(value ?? '').trim();
        if (!text.startsWith('```')) return text;
        const firstBreak = text.indexOf('\n');
        const body = firstBreak >= 0 ? text.slice(firstBreak + 1) : text.slice(3);
        const lastFence = body.lastIndexOf('```');
        return (lastFence >= 0 ? body.slice(0, lastFence) : body).trim();
    }

    function extractString(source, start) {
        let output = '';
        let escaped = false;
        for (let index = start; index < source.length; index += 1) {
            const ch = source[index];
            if (escaped) {
                escaped = false;
                if (ch === 'u' && /^[0-9a-fA-F]{4}$/.test(source.slice(index + 1, index + 5))) {
                    output += String.fromCharCode(Number.parseInt(source.slice(index + 1, index + 5), 16));
                    index += 4;
                } else output += simpleEscape(ch) ?? ch;
            } else if (ch === '\\') escaped = true;
            else if (ch === '"') {
                const rest = source.slice(index + 1).trimStart();
                if (!rest || rest.startsWith('}') || rest.startsWith(',')) return output;
                output += '"';
            } else output += ch;
        }
        return output;
    }

    function extractContent(value) {
        if (value && typeof value === 'object') return typeof value.content === 'string' ? value.content : '';
        const raw = stripFence(value);
        if (!raw) return '';
        try {
            const parsed = JSON.parse(raw);
            if (typeof parsed?.content === 'string') return parsed.content;
        } catch (_) {}
        const key = raw.indexOf('"content"');
        if (key < 0) return '';
        const colon = raw.indexOf(':', key + 9);
        if (colon < 0) return '';
        const quote = raw.indexOf('"', colon + 1);
        return quote < 0 ? '' : extractString(raw, quote + 1);
    }

export { stripFence, extractString, extractContent };
