// @ts-nocheck
import { STREAM_LIMIT } from '../config/app.ts';
import { streamError } from './errors.ts';
    class ArgumentReader {
        constructor() {
            this.raw = ''; this.depth = 0; this.field = ''; this.key = '';
            this.mode = ''; this.expectKey = false; this.valueExpected = false;
            this.escape = ''; this.high = ''; this.closed = false;
            this.contentKeys = 0; this.valid = false; this.finished = false;
            this.emittedChars = 0; this.sawRawControl = false;
        }
        isPrimaryPayloadKey(name) {
            return name === 'content' || (this.contentKeys === 0 && /^(?:response|text|output|body|reply)$/i.test(name));
        }
        feed(fragment) {
            if (this.finished) throw streamError('arguments_after_end');
            if (typeof fragment !== 'string') throw streamError('invalid_arguments_type');
            if (this.raw.length + fragment.length > STREAM_LIMIT) throw streamError('arguments_too_large');
            this.raw += fragment;
            let out = '';
            const emit = text => {
                text = this.high + text; this.high = '';
                const last = text.charCodeAt(text.length - 1);
                if (last >= 0xd800 && last <= 0xdbff) { this.high = text.slice(-1); text = text.slice(0, -1); }
                this.emittedChars += text.length;
                out += text;
            };
            for (const ch of fragment) {
                if (this.mode) {
                    if (this.escape) {
                        this.escape += ch;
                        const size = this.escape[1] === 'u' ? 6 : 2;
                        if (this.escape.length < size) continue;
                        let decoded;
                        try { decoded = JSON.parse('"' + this.escape + '"'); }
                        catch {
                            // 容忍部分反代生成的非标准反斜杠转义（如 \' 或裸反斜杠），不因单个转义字符炸断整轮流式输出
                            decoded = simpleEscape(this.escape[1]) ?? this.escape.slice(1);
                        }
                        if (this.mode === 'content') emit(decoded);
                        if (this.mode === 'key') this.key += decoded;
                        this.escape = '';
                    } else if (ch === '\\') this.escape = ch;
                    else if (ch === '"') {
                        if (this.mode === 'key') {
                            this.field = this.key; this.expectKey = false;
                            if (this.isPrimaryPayloadKey(this.field)) this.contentKeys++;
                            if (this.contentKeys > 1) throw streamError('duplicate_content_field');
                        } else if (this.mode === 'content') {
                            // Keep a dangling high surrogate until validation; never display a broken unit.
                            this.closed = true;
                        }
                        this.mode = '';
                    } else {
                        if (ch.charCodeAt(0) < 32) {
                            // 容忍反代重拼 JSON 字符串时混入的裸换行/制表符（\n/\r/\t），避免抛 invalid_argument_character 导致整轮空回
                            if (this.mode === 'content') {
                                this.sawRawControl = true;
                                emit(ch);
                                continue;
                            }
                            if (ch === '\n' || ch === '\r' || ch === '\t') continue;
                            throw streamError('invalid_argument_character');
                        }
                        if (this.mode === 'key') this.key += ch;
                        if (this.key.length > 4096) throw streamError('argument_key_too_large');
                        if (this.mode === 'content') emit(ch);
                    }
                    continue;
                }
                if (ch === '"') {
                    this.mode = this.depth === 1 && this.expectKey ? 'key'
                        : this.depth === 1 && this.valueExpected && this.isPrimaryPayloadKey(this.field) ? 'content' : 'skip';
                    this.key = ''; this.valueExpected = false;
                } else if (ch === '{' || ch === '[') {
                    this.depth++; if (this.depth === 1 && ch === '{') this.expectKey = true;
                } else if (ch === '}' || ch === ']') this.depth--;
                else if (this.depth === 1 && ch === ':') this.valueExpected = true;
                else if (this.depth === 1 && ch === ',') { this.expectKey = true; this.valueExpected = false; this.field = ''; }
            }
            return out;
        }
        finish(allowPartial = false) {
            if (this.finished) return '';
            this.finished = true;
            try {
                const value = JSON.parse(this.raw);
                const strVal = value && !Array.isArray(value)
                    ? (typeof value.content === 'string' ? value.content : Object.values(value).find(v => typeof v === 'string'))
                    : undefined;
                this.valid = Boolean(typeof strVal === 'string' && this.contentKeys === 1);
            } catch {
                this.valid = Boolean(this.sawRawControl && this.closed && this.contentKeys === 1);
            }
            this.raw = '';
            // 若反代在截断时仍标了 finish_reason='tool_calls'/'stop'（allowPartial=false），只要已提取出有效正文或闭合空串，保留已收内容而不抛错炸流
            if (!this.valid && !allowPartial && this.emittedChars === 0 && !this.closed) {
                throw streamError('incomplete_arguments');
            }
            const tail = (this.valid || this.emittedChars > 0) ? this.high : '';
            this.high = ''; this.escape = '';
            return tail;
        }
    }

export { ArgumentReader };
