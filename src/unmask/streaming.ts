// @ts-nocheck
import { NSFW_BROAD_SET } from './charsets.ts';
import { unmaskNSFWTokens } from './restore.ts';
import { MASKED_PROPER_PREFIXES, MAX_MASKED_PREFIX_LEN, STREAM_TAIL_HOLD_RX } from './prefixes.ts';
    class StreamingUnmasker {
        constructor(enabled = true) {
            this.enabled = enabled;
            this.carry = '';
        }
        feed(chunkText) {
            if (!this.enabled || typeof chunkText !== 'string' || !chunkText) return chunkText || '';
            const rawCombined = this.carry + chunkText;
            this.carry = '';
            const preTail = rawCombined.match(STREAM_TAIL_HOLD_RX);
            let holdLen = (preTail && preTail[0].length <= 24) ? preTail[0].length : 0;
            const rawPrefixMax = Math.min(MAX_MASKED_PREFIX_LEN, rawCombined.length);
            for (let len = rawPrefixMax; len > holdLen; len--) {
                const cand = rawCombined.slice(-len);
                if (cand.includes('-') && MASKED_PROPER_PREFIXES.has(cand)) {
                    holdLen = len;
                    break;
                }
            }
            if (holdLen > 0) {
                // 若尾部在右侧仍可能继续追加字符形成更长的还原词（如 "母子-禁" 后跟 "忌"、"亲生-儿" 后跟 "子"），一律先暂存等待下一包或 flush！
                this.carry = rawCombined.slice(-holdLen);
                const headPart = rawCombined.slice(0, -holdLen);
                return headPart ? unmaskNSFWTokens(headPart) : '';
            }
            let buf = unmaskNSFWTokens(rawCombined);
            // 优先匹配多字前缀（如 母子/催情/幼儿/年方/蒙汗/ショ 等），避免被下方的单字 MASKED_PROPER_PREFIXES（如 '子'/'情'）提前截断拆散！
            if (buf.length >= 2) {
                const multiPrefix = buf.match(/(?:[A-Za-z]{2,12}[\u2060-]?|1[0-7]|十[一二三四五六七][二三四五六七八]?|(?:ショ|フェ|パイ|オナ|レイ)[ァ-ヶー]*|(?:幼\s*[儿稚]|小\s*学|学\s*校|雌\s*小|含\s*苞|尚\s*未|年\s*方|童\s*[颜养]|合\s*法|福\s*利|强\s*行|霸\s*王|酒\s*后|近\s*[亲親]|同\s*[母父]|养\s*父|师\s*徒|催\s*眠|蒙\s*汗|催\s*情|昏\s*睡|肉\s*体|母\s*狗|处\s*女|處\s*女|(?:父|母|兄|姐|叔|爷|公)\s*[女子妹弟侄孙媳]))$/);
                if (multiPrefix) {
                    this.carry = multiPrefix[0];
                    return buf.slice(0, -multiPrefix[0].length);
                }
            }
            const maxCheck = Math.min(MAX_MASKED_PREFIX_LEN, buf.length);
            for (let len = maxCheck; len >= 1; len--) {
                const suffix = buf.slice(-len);
                if (MASKED_PROPER_PREFIXES.has(suffix)) {
                    this.carry = suffix;
                    return buf.slice(0, -len);
                }
            }
            const tailMatch = buf.match(STREAM_TAIL_HOLD_RX);
            if (tailMatch && tailMatch[0].length <= 24) {
                const holdLen = tailMatch[0].length;
                this.carry = buf.slice(-holdLen);
                return buf.slice(0, -holdLen);
            }
            if (buf.length >= 1) {
                const wordTail = buf.match(/(?:[A-Za-z]{1,12}[\u2060-]?|1[0-7]?|十(?:[一二三四五六七][二三四五六七八]?)?|[ロシフパオレ][ョェイナ]?|(?:幼\s*[儿稚]?|小\s*学?|学\s*校?|雌\s*小?|含\s*苞?|尚\s*未?|年\s*方?|童\s*[颜养]?|合\s*法?|福\s*利?|强\s*行?|霸\s*王?|酒\s*后?|近\s*[亲親]?|同\s*[母父]?|养\s*父?|师\s*徒?|催\s*眠?|蒙\s*汗?|催\s*情?|昏\s*睡?|肉\s*体?|母\s*狗?|处\s*女?|處\s*女?|(?:父|母|兄|姐|叔|爷|公)(?:\s*[女子妹弟侄孙媳])?))$/);
                if (wordTail) {
                    this.carry = wordTail[0];
                    return buf.slice(0, -wordTail[0].length);
                }
                const lastCh = buf[buf.length - 1];
                if (NSFW_BROAD_SET.has(lastCh) || /[0-9A-Za-zロシフパオレ\u2060-]/.test(lastCh)) {
                    this.carry = lastCh;
                    return buf.slice(0, -1);
                }
            }
            return buf;
        }
        flush() {
            if (!this.carry) return '';
            const out = this.enabled ? unmaskNSFWTokens(this.carry) : this.carry;
            this.carry = '';
            return out;
        }
    }

export { StreamingUnmasker };
