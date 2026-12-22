// @ts-nocheck
    function estimateTextTokenCount(text) {
        if (typeof text !== 'string' || !text) return 0;
        let cjk = 0;
        let asciiWords = 0;
        let inAsciiWord = false;
        let asciiOther = 0;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            if (
                (code >= 0x3000 && code <= 0x9fff) ||
                (code >= 0xac00 && code <= 0xd7af) ||
                (code >= 0xff00 && code <= 0xffef)
            ) {
                cjk++;
                inAsciiWord = false;
            } else if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95) {
                if (!inAsciiWord) {
                    asciiWords++;
                    inAsciiWord = true;
                } else {
                    asciiOther++;
                }
            } else {
                inAsciiWord = false;
                if (code > 32) asciiOther++;
            }
        }
        return Math.ceil(cjk * 1.15 + asciiWords * 1.15 + asciiOther * 0.35);
    }

    function estimateContentTokenCount(content) {
        if (typeof content === 'string') return estimateTextTokenCount(content);
        if (!Array.isArray(content)) return 0;
        let total = 0;
        for (let i = 0; i < content.length; i++) {
            const p = content[i];
            if (!p) continue;
            if (typeof p === 'string') total += estimateTextTokenCount(p);
            else if (typeof p.text === 'string') total += estimateTextTokenCount(p.text);
            else if (p.type === 'image_url' || p.image_url || p.inlineData || p.inline_data) total += 258;
        }
        return total;
    }

    function estimateRequestInputTokens(bodyObj) {
        if (!bodyObj || typeof bodyObj !== 'object') return 0;
        let total = 0;
        if (Array.isArray(bodyObj.messages)) {
            for (let i = 0; i < bodyObj.messages.length; i++) {
                const m = bodyObj.messages[i];
                if (!m || typeof m !== 'object') continue;
                total += 4 + estimateContentTokenCount(m.content);
                if (Array.isArray(m.tool_calls) && m.tool_calls.length > 0) {
                    try { total += estimateTextTokenCount(JSON.stringify(m.tool_calls)); } catch (_) {}
                }
            }
            total += 3;
        }
        if (bodyObj.systemInstruction) {
            total += estimateContentTokenCount(bodyObj.systemInstruction.parts || bodyObj.systemInstruction);
        }
        if (Array.isArray(bodyObj.contents)) {
            for (let i = 0; i < bodyObj.contents.length; i++) {
                const c = bodyObj.contents[i];
                if (!c || typeof c !== 'object') continue;
                total += 4 + estimateContentTokenCount(c.parts);
            }
        }
        if (Array.isArray(bodyObj.tools) && bodyObj.tools.length > 0) {
            try { total += estimateTextTokenCount(JSON.stringify(bodyObj.tools)); } catch (_) {}
        }
        return total;
    }

export { estimateTextTokenCount, estimateContentTokenCount, estimateRequestInputTokens };
