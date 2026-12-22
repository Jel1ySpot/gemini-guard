// @ts-nocheck
import { CORE_NSFW_PAIRS } from './core-pairs.ts';
import { ALL_NSFW_PASS_PAIRS } from './pair-sets.ts';
import { hasNsfwContextSignal, splitProhibitedGatewayWordsOutsideTags } from './gateway.ts';
import { splitAdaptiveSplicedRoots } from './adaptive.ts';
    /** 对非保护纯文本块统一执行网关拆词、固定词对替换与自适应拼接拆词 */
    function maskChunkWithPairsAndRoots(chunk, pairs, runGateway = true, includeContextual = false) {
        if (!chunk) return chunk;
        let out = runGateway ? splitProhibitedGatewayWordsOutsideTags(chunk) : chunk;
        for (let i = 0; i < pairs.length; i++) {
            const pair = pairs[i];
            if (out.indexOf(pair[0]) !== -1) {
                out = out.split(pair[0]).join(pair[1]);
            }
        }
        return splitAdaptiveSplicedRoots(out, includeContextual);
    }

    function maskNSFWTokens(str) {
        if (typeof str !== 'string' || !str) return str;
        const hasSignal = hasNsfwContextSignal(str);
        const activePairs = hasSignal ? ALL_NSFW_PASS_PAIRS : CORE_NSFW_PAIRS;
        const s = splitProhibitedGatewayWordsOutsideTags(str);
        const segs = s.split(/(<[^>]*>)/g);
        for (let idx = 0; idx < segs.length; idx += 2) {
            segs[idx] = maskChunkWithPairsAndRoots(segs[idx], activePairs, false, hasSignal);
        }
        return segs.join('');
    }

    function maskNSFWTokensSafe(str, opts = null) {
        if (typeof str !== 'string' || !str) return str;
        if (!opts || (!opts.structuredSafe && !opts.corePairsOnly)) {
            return maskNSFWTokens(str);
        }
        const hasSignal = !opts.corePairsOnly && hasNsfwContextSignal(str);
        const pairs = hasSignal ? ALL_NSFW_PASS_PAIRS : CORE_NSFW_PAIRS;
        const protectedRx = /(```[\s\S]*?```|`[^`\n]+`|\bCREATE\s+(?:TABLE|INDEX|VIEW|TRIGGER)\b[\s\S]*?;|<[^>]*>|"(?:[^"\\]|\\.)*"(?=\s*:))/gi;
        const segs = str.split(protectedRx);
        for (let idx = 0; idx < segs.length; idx += 2) {
            segs[idx] = maskChunkWithPairsAndRoots(segs[idx], pairs, !opts.corePairsOnly, hasSignal);
        }
        return segs.join('');
    }

export { maskChunkWithPairsAndRoots, maskNSFWTokens, maskNSFWTokensSafe };
