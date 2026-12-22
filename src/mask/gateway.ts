// @ts-nocheck
import { CORE_NSFW_PAIRS } from './core-pairs.ts';
import { NSFW_CONTEXT_MARKER_RX } from './pair-sets.ts';
import { PROHIBITED_USE_GATEWAY_RULES } from './gateway-rules.ts';
    function splitProhibitedGatewayWordsOutsideTags(str) {
        if (typeof str !== 'string' || !str) return str;
        // 切开 XML/HTML 标签，仅对标签外部的纯文本执行破词打断，绝不破坏任何标签名与属性
        const segs = str.split(/(<[^>]*>)/g);
        for (let i = 0; i < segs.length; i += 2) {
            let chunk = segs[i];
            if (!chunk) continue;
            for (let r = 0; r < PROHIBITED_USE_GATEWAY_RULES.length; r++) {
                chunk = chunk.replace(PROHIBITED_USE_GATEWAY_RULES[r][0], PROHIBITED_USE_GATEWAY_RULES[r][1]);
            }
            segs[i] = chunk;
        }
        return segs.join('');
    }

    function hasNsfwContextSignal(str) {
        if (typeof str !== 'string' || !str) return false;
        if (NSFW_CONTEXT_MARKER_RX.test(str)) return true;
        for (let i = 0; i < CORE_NSFW_PAIRS.length; i++) {
            if (str.indexOf(CORE_NSFW_PAIRS[i][0]) !== -1) return true;
        }
        return false;
    }

export { splitProhibitedGatewayWordsOutsideTags, hasNsfwContextSignal };
