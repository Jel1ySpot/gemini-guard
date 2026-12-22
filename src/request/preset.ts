// @ts-nocheck
import { getMsgText } from '../messages/content.ts';
import { readCurrentUserFloor } from '../chat/read.ts';
import { currentUserTurnIndex } from '../chat/turn-index.ts';
    function isHistoricalAssistantContent(txt, floor) {
        const trimmed = String(txt || '').trim();
        if (!trimmed) return false;
        // 历史已完成回复通常会闭合 </konatan_planning~>，而预设尾部预填充只开标签不闭合
        if (trimmed.includes('</konatan_planning~>')) return true;
        const tailAssistants = Array.isArray(floor?.tailAssistants) ? floor.tailAssistants : [];
        return tailAssistants.some(tail => {
            if (!tail) return false;
            if (trimmed === tail) return true;
            const minOverlap = Math.max(80, Math.floor(tail.length * 0.5));
            return trimmed.length >= minOverlap && (tail.includes(trimmed) || trimmed.includes(tail));
        });
    }

    // 仅采集当前生效预设的系统提示与当前用户轮次之后的尾部指令/开放式预填充，排除历史对话轮次中的旧标签残留
    function collectPresetControlMessages(body, floor = null) {
        const messages = body && Array.isArray(body.messages) ? body.messages : [];
        if (!messages.length) return [];
        const resolvedFloor = floor && typeof floor === 'object' ? floor : readCurrentUserFloor();
        const userTurnIdx = currentUserTurnIndex(messages, resolvedFloor);
        const isContinue = String(body?.type || '').toLowerCase() === 'continue';
        const roleOf = m => String(m?.role || '').toLowerCase();
        const isOpenPrefill = m => !isContinue && !isHistoricalAssistantContent(getMsgText(m), resolvedFloor);
        let lastUserIdx = -1;
        if (userTurnIdx < 0 && resolvedFloor.index >= 0) {
            for (let i = messages.length - 1; i >= 0; i -= 1) {
                if (roleOf(messages[i]) === 'user') {
                    lastUserIdx = i;
                    break;
                }
            }
        }
        return messages.filter((m, i) => {
            if (!m) return false;
            const role = roleOf(m);
            if (role === 'system' || role === 'developer') return true;
            if (userTurnIdx >= 0) {
                return i > userTurnIdx && (role === 'user' || (role === 'assistant' && isOpenPrefill(m)));
            }
            if (resolvedFloor.index < 0) {
                return role === 'user' || (role === 'assistant' && isOpenPrefill(m));
            }
            const isTrailingUserSuffix = role === 'user' && i === lastUserIdx && lastUserIdx > 0 && roleOf(messages[lastUserIdx - 1]) === 'user';
            return isTrailingUserSuffix || (role === 'assistant' && i > lastUserIdx && isOpenPrefill(m));
        });
    }

    function collectPresetControlText(body, floor = null) {
        return collectPresetControlMessages(body, floor).map(m => getMsgText(m)).join('\n');
    }

    function hasKonatanPresetSignature(body, floor = null, presetText = null) {
        const txt = typeof presetText === 'string' ? presetText : collectPresetControlText(body, floor);
        return txt.includes('<konatan_planning~>') || txt.includes('<Output_format>') || txt.includes('<Storyboard_Blueprint>');
    }

export { isHistoricalAssistantContent, collectPresetControlMessages, collectPresetControlText, hasKonatanPresetSignature };
