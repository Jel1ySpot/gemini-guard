// @ts-nocheck
import { SYSTEM_PROMPT_TARGET_CHARS, USER_INPUT_TARGET_CHARS } from '../config/request.ts';
import { runtime } from '../core/runtime.ts';
import { normalizeTextLibrarySlot } from './store.ts';
import { sanitizeForArgonClassifiers } from '../sanitize/classifiers.ts';
import { maskNSFWTokensSafe } from '../mask/apply.ts';
    function randomTextSlice(source, targetChars) {
        const units = Array.from(String(source || ''));
        if (units.length <= targetChars) return units.join('');
        const start = Math.floor(Math.random() * (units.length - targetChars + 1));
        return units.slice(start, start + targetChars).join('');
    }

    function sanitizeCustomLibrarySlice(sliceText, opts = null) {
        if (!sliceText) return '';
        const cleaned = sanitizeForArgonClassifiers(sliceText, false, false, {
            modelProfile: opts?.modelProfile || '4a',
            cleanRoute: opts?.cleanRoute !== false,
            cleanJailbreak: opts?.cleanJailbreak !== false,
            sanitizeThinkingConflict: opts?.sanitizeThinkingConflict !== false,
        });
        return opts?.applyMask === false
            ? cleaned
            : maskNSFWTokensSafe(cleaned, { structuredSafe: true });
    }

    function promptLibraryText(opts = null) {
        const raw = randomTextSlice(runtime.textLibrary?.systemPromptText, SYSTEM_PROMPT_TARGET_CHARS);
        return normalizeTextLibrarySlot(runtime.textLibrary?.systemPromptSlot) === 0 ? raw : sanitizeCustomLibrarySlice(raw, opts);
    }

    function userInputLibraryText(opts = null) {
        const raw = randomTextSlice(runtime.textLibrary?.userInputText, USER_INPUT_TARGET_CHARS);
        return normalizeTextLibrarySlot(runtime.textLibrary?.userInputSlot) === 0 ? raw : sanitizeCustomLibrarySlice(raw, opts);
    }

    // 严格语义隔离封装：防止 14460 字静物文库或 7514 字参考文库被模型当成当前故事设定混入分镜手记或正文！
export { randomTextSlice, sanitizeCustomLibrarySlice, promptLibraryText, userInputLibraryText };
