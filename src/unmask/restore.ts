// @ts-nocheck
import { ALL_NSFW_PASS_PAIRS, EXTRA_UNMASK_ONLY_PAIRS } from '../mask/pair-sets.ts';
import { PROHIBITED_USE_UNMASK_RULES } from '../mask/unmask-rules.ts';
import { CJK_HYPHEN_UNMASK_RX, NSFW_BROAD_SET, NSFW_STRICT_SET } from './charsets.ts';
    function unmaskNSFWTokens(str) {
        if (typeof str !== 'string' || !str) return str;
        let s = str;
        if (s.indexOf('-') !== -1) {
            for (let i = 0; i < EXTRA_UNMASK_ONLY_PAIRS.length; i++) {
                const pair = EXTRA_UNMASK_ONLY_PAIRS[i];
                if (s.indexOf(pair[1]) !== -1) {
                    s = s.split(pair[1]).join(pair[0]);
                }
            }
            for (let i = 0; i < ALL_NSFW_PASS_PAIRS.length; i++) {
                const pair = ALL_NSFW_PASS_PAIRS[i];
                if (s.indexOf(pair[1]) !== -1) {
                    s = s.split(pair[1]).join(pair[0]);
                }
            }
            for (let r = 0; r < PROHIBITED_USE_UNMASK_RULES.length; r++) {
                if (s.indexOf('-') === -1) break;
                s = s.replace(PROHIBITED_USE_UNMASK_RULES[r][0], PROHIBITED_USE_UNMASK_RULES[r][1]);
            }
            if (s.indexOf('-') !== -1) {
                for (let pass = 0; pass < 4; pass++) {
                    const prev = s;
                    s = s.replace(CJK_HYPHEN_UNMASK_RX, (m, a, b) => (
                        NSFW_STRICT_SET.has(a) || NSFW_STRICT_SET.has(b) || (NSFW_BROAD_SET.has(a) && NSFW_BROAD_SET.has(b))
                            ? a + b
                            : m
                    ));
                    if (s === prev || s.indexOf('-') === -1) break;
                }
            }
        }
        if (s.indexOf('\u2060') !== -1) {
            s = s.replace(/\u2060/g, '');
        }
        return s;
    }

    // 输出防污染剥离器：若模型偶发复读了本插件注入的元标签或垫片块，在落盘与非流式输出中自动静默抹除，绝不污染正文与历史楼层
export { unmaskNSFWTokens };
