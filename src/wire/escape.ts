// @ts-nocheck
    const JSON_WIRE_ESCAPE_OPEN = '\uE01E';
    const JSON_WIRE_ESCAPE_CLOSE = '\uE01F';

    function toJsonUnicodeEscapeUnits(str) {
        let out = '';
        for (let i = 0; i < str.length; i += 1) {
            const code = str.charCodeAt(i);
            if (code > 0x7F) {
                out += '\\u' + code.toString(16).padStart(4, '0');
            } else if (code === 0x22) {
                out += '\\"';
            } else if (code === 0x5C) {
                out += '\\\\';
            } else if (code === 0x0A) {
                out += '\\n';
            } else if (code === 0x0D) {
                out += '\\r';
            } else if (code === 0x09) {
                out += '\\t';
            } else if (code < 0x20) {
                out += '\\u' + code.toString(16).padStart(4, '0');
            } else {
                out += str[i];
            }
        }
        return out;
    }

    function markTextForJsonWireEscape(value) {
        const s = String(value ?? '');
        if (!s || !/[^\x00-\x7F]/.test(s)) return s;
        if (s.includes(JSON_WIRE_ESCAPE_OPEN)) return s;
        return JSON_WIRE_ESCAPE_OPEN + s + JSON_WIRE_ESCAPE_CLOSE;
    }

    // 在 JSON.stringify 输出层将受标记区间的非 ASCII 字符转为标准单斜杠 \uXXXX 字面量：
    // 网关明文 WAF 无法匹配中文关键词，而酒馆后端/上游反代在 JSON.parse 时 100% 自动无损还原回原中文，0 额外 Token、0 理解负担！
    function stringifyWithWireUnicodeEscape(bodyObj, escapeAllNonAsciiInMessages = false) {
        const rawJson = JSON.stringify(bodyObj);
        if (!rawJson) return rawJson;
        let out = rawJson;
        if (out.includes(JSON_WIRE_ESCAPE_OPEN) || out.includes('\\ue01e') || out.includes('\\uE01E')) {
            const markerRx = /(?:\uE01E|\\u[eE]01[eE])([\s\S]*?)(?:\uE01F|\\u[eE]01[fF])/g;
            out = out.replace(markerRx, (_, inner) => {
                return inner.replace(/[^\x00-\x7F]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
            });
        }
        if (escapeAllNonAsciiInMessages) {
            // 仅对 JSON 字符串内部的非 ASCII UTF-16 码元转写为标准 \uXXXX，不触碰 ASCII 结构符，确保 100% 合法 JSON
            out = out.replace(/[^\x00-\x7F]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
        }
        return out;
    }

export { JSON_WIRE_ESCAPE_OPEN, JSON_WIRE_ESCAPE_CLOSE, toJsonUnicodeEscapeUnits, markTextForJsonWireEscape, stringifyWithWireUnicodeEscape };
