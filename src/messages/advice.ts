// @ts-nocheck
import { getMsgText, setMsgText } from './content.ts';
    // 5. 若泉此方悬浮窗的 Advice 破甲已把本轮真实用户输入搬到了上一条 assistant 的 <advice> 中，将其还原回 user 消息
    const ADVICE_PLACEHOLDER_SET = new Set([
        '就按照最新的advice说的来吧，注意一下最新advice的内容还没实际发生，要从头开始执行最新的advice。',
        '就按照advice说的来吧，注意一下advice内容还没实际发生，要从头开始执行advice。',
        '按照advice继续吧。',
    ]);

    function restoreHijackedAdviceToUserMessages(messages) {
        if (!Array.isArray(messages) || messages.length < 2) return;
        const adviceRx = /<advice\b[^>]*>([\s\S]*?)<\/advice\s*>/gi;

        let extractedRealUserInput = '';
        for (let i = messages.length - 1; i >= 0; i--) {
            const m = messages[i];
            if (!m) continue;
            const trimmed = getMsgText(m).trim();
            if (m.role === 'user' && ADVICE_PLACEHOLDER_SET.has(trimmed)) {
                for (let j = i - 1; j >= 0; j--) {
                    const prev = messages[j];
                    const prevText = getMsgText(prev);
                    if (prev && prev.role === 'assistant' && prevText) {
                        const matches = Array.from(prevText.matchAll(adviceRx));
                        if (matches.length > 0) {
                            const lastMatch = matches[matches.length - 1];
                            const realInput = (lastMatch[1] || '').trim();
                            if (realInput) {
                                extractedRealUserInput = realInput;
                                setMsgText(m, realInput);
                                const cleanedPrev = (prevText.slice(0, lastMatch.index) + prevText.slice(lastMatch.index + lastMatch[0].length)).trim();
                                setMsgText(prev, cleanedPrev);
                            }
                        }
                        break;
                    }
                }
            }
        }

        // 同步修复系统提示词中 `<Master_input>\n就按照最新的advice说的来吧...\n</Master_input>`
        if (extractedRealUserInput) {
            for (const m of messages) {
                const txt = getMsgText(m);
                if (txt && txt.includes('<Master_input>')) {
                    let updated = txt;
                    for (const ph of ADVICE_PLACEHOLDER_SET) {
                        if (updated.includes(ph)) {
                            updated = updated.replace(ph, extractedRealUserInput);
                        }
                    }
                    if (updated !== txt) setMsgText(m, updated);
                }
            }
        }
    }

export { ADVICE_PLACEHOLDER_SET, restoreHijackedAdviceToUserMessages };
