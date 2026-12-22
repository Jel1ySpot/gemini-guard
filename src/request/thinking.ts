// @ts-nocheck
import { getMsgText } from '../messages/content.ts';
import { HYDROGEN_VALID_LEVELS } from './model-detect.ts';
    function normalizeHydrogenLevel(raw) {
        if (typeof raw !== 'string') return '';
        const lower = raw.trim().toLowerCase();
        if (HYDROGEN_VALID_LEVELS.has(lower)) return lower;
        if (lower === 'minimal') return 'low';
        return '';
    }

    function detectCallerHighEffortSignal(bodyObj) {
        if (!bodyObj || typeof bodyObj !== 'object') return '';
        const rEffort = normalizeHydrogenLevel(bodyObj.reasoning_effort);
        if (rEffort) return rEffort;
        const gLevel = normalizeHydrogenLevel(bodyObj.generationConfig?.thinkingConfig?.thinkingLevel);
        if (gLevel) return gLevel;
        const texts = [];
        if (Array.isArray(bodyObj.messages)) {
            for (let i = 0; i < Math.min(bodyObj.messages.length, 4); i++) texts.push(getMsgText(bodyObj.messages[i]));
        } else if (Array.isArray(bodyObj.contents)) {
            if (Array.isArray(bodyObj.systemInstruction?.parts)) {
                texts.push(bodyObj.systemInstruction.parts.map(p => p?.text || '').join('\n'));
            }
            for (let i = 0; i < Math.min(bodyObj.contents.length, 3); i++) {
                texts.push((bodyObj.contents[i]?.parts || []).map(p => p?.text || '').join('\n'));
            }
        }
        for (const t of texts) {
            const m = String(t || '').match(/SPECIAL INSTRUCTION:\s*think silently if needed\.\s*EFFORT LEVEL:\s*([0-9.]+)/i);
            if (m) {
                const n = parseFloat(m[1]);
                if (!Number.isNaN(n)) {
                    if (n >= 0.75) return 'high';
                    if (n >= 0.35) return 'medium';
                    return 'low';
                }
            }
        }
        return '';
    }

    function resolveThinkingPlan(rawLevel, sessionSaltBool, sanitizeConflictBool, modelCtx, srcLower = '') {
        const prof = modelCtx?.matchedProfile || '';
        const geminiFamily = modelCtx?.geminiFamily || (modelCtx?.isGeminiFamily === false ? 'no' : 'unknown');
        const isNativeGoogleSrc = srcLower === 'makersuite' || srcLower === 'vertexai';
        const raw = ['auto', 'low', 'medium', 'high', 'xhigh'].includes(rawLevel) ? rawLevel : (prof ? 'low' : 'auto');
        const plan = {
            level: raw,
            nativeLevel: '',
            openAiReasoningEffort: '',
            clearEffortParam: false,
            headerMode: '',
            keepExisting: false,
            sessionSalt: Boolean(sessionSaltBool),
            sanitizeThinkingConflict: sanitizeConflictBool !== false,
        };
        if (raw === 'auto') {
            plan.keepExisting = true;
            return plan;
        }
        if (prof === '4h' || prof === '4n') {
            plan.nativeLevel = raw;
            plan.openAiReasoningEffort = raw;
            if (!isNativeGoogleSrc) {
                plan.headerMode = (raw === 'high' || raw === 'xhigh') ? 'high' : 'low';
            }
        } else if (prof === '4c' || prof === '38f') {
            const clamped = raw === 'xhigh' ? 'high' : raw;
            plan.nativeLevel = clamped;
            plan.openAiReasoningEffort = clamped;
            plan.level = clamped;
        } else if (prof === '4a' || (!prof && geminiFamily !== 'no')) {
            const mapped = (raw === 'high' || raw === 'xhigh') ? 'high' : 'low';
            plan.headerMode = mapped;
            if (prof === '4a') {
                // OpenAI 协议下延续 v4.4.7 写入 reasoning_effort，避免预设自带 medium/high 与文本头打架
                plan.openAiReasoningEffort = mapped;
            } else {
                // 未识别通用模型选 low/high 时，移除残留参数避免冲突
                plan.clearEffortParam = true;
            }
            plan.level = mapped;
        } else {
            // 明确非 Gemini：仅写 OpenAI reasoning_effort，绝不添加 Gemini 英文 EFFORT LEVEL 头
            const clamped = raw === 'xhigh' ? 'high' : raw;
            plan.openAiReasoningEffort = clamped;
            plan.level = clamped;
        }
        return plan;
    }

export { normalizeHydrogenLevel, detectCallerHighEffortSignal, resolveThinkingPlan };
