// @ts-nocheck
import { SCRIPT_NAME, TEXT_LIBRARY_SETTINGS_KEY } from '../config/app.ts';
import { DEFAULT_SYSTEM_PROMPT_LIBRARY_TEXT, DEFAULT_USER_INPUT_LIBRARY_TEXT } from './defaults.ts';
import { runtime } from '../core/runtime.ts';
import { settingsStorage } from '../host/storage.ts';
    function normalizeTextLibrarySlot(slot) {
        const value = Number(slot);
        return Number.isInteger(value) && value >= 0 && value <= 3 ? value : 0;
    }

    function textLibraryDefaultText(kind) {
        return kind === 'user' ? DEFAULT_USER_INPUT_LIBRARY_TEXT : DEFAULT_SYSTEM_PROMPT_LIBRARY_TEXT;
    }

    function textLibrarySlotText(kind, slot = null) {
        const isUser = kind === 'user';
        const activeSlot = normalizeTextLibrarySlot(slot === null
            ? runtime.textLibrary[isUser ? 'userInputSlot' : 'systemPromptSlot']
            : slot);
        if (activeSlot === 0) return textLibraryDefaultText(kind);
        const slots = runtime.textLibrary[isUser ? 'userInputSlots' : 'systemPromptSlots'];
        return String(slots?.[activeSlot - 1] || '');
    }

    function syncActiveTextLibraryValues() {
        runtime.textLibrary.systemPromptSlot = normalizeTextLibrarySlot(runtime.textLibrary.systemPromptSlot);
        runtime.textLibrary.userInputSlot = normalizeTextLibrarySlot(runtime.textLibrary.userInputSlot);
        runtime.textLibrary.systemPromptText = textLibrarySlotText('system');
        runtime.textLibrary.userInputText = textLibrarySlotText('user');
    }

    function loadTextLibrary() {
        runtime.textLibrary.systemPromptText = DEFAULT_SYSTEM_PROMPT_LIBRARY_TEXT;
        runtime.textLibrary.userInputText = DEFAULT_USER_INPUT_LIBRARY_TEXT;
        runtime.textLibrary.systemPromptSlots = ['', '', ''];
        runtime.textLibrary.userInputSlots = ['', '', ''];
        runtime.textLibrary.systemPromptSlot = 0;
        runtime.textLibrary.userInputSlot = 0;
        try {
            const raw = settingsStorage()?.getItem(TEXT_LIBRARY_SETTINGS_KEY);
            if (raw) {
                const saved = JSON.parse(raw);
                if (Array.isArray(saved.systemPromptSlots)) runtime.textLibrary.systemPromptSlots = saved.systemPromptSlots.slice(0, 3).map(value => String(value || '')).concat(['', '', '']).slice(0, 3);
                if (Array.isArray(saved.userInputSlots)) runtime.textLibrary.userInputSlots = saved.userInputSlots.slice(0, 3).map(value => String(value || '')).concat(['', '', '']).slice(0, 3);
                if (Number.isInteger(saved.systemPromptSlot)) runtime.textLibrary.systemPromptSlot = normalizeTextLibrarySlot(saved.systemPromptSlot);
                if (Number.isInteger(saved.userInputSlot)) runtime.textLibrary.userInputSlot = normalizeTextLibrarySlot(saved.userInputSlot);
            }
        } catch (error) {
            console.warn(`[${SCRIPT_NAME}] 文本库读取失败`, error);
        }
        syncActiveTextLibraryValues();
    }

    function saveTextLibrary() {
        syncActiveTextLibraryValues();
        try {
            settingsStorage()?.setItem(TEXT_LIBRARY_SETTINGS_KEY, JSON.stringify({
                systemPromptSlots: runtime.textLibrary.systemPromptSlots,
                userInputSlots: runtime.textLibrary.userInputSlots,
                systemPromptSlot: runtime.textLibrary.systemPromptSlot,
                userInputSlot: runtime.textLibrary.userInputSlot,
            }));
        } catch (error) {
            console.warn(`[${SCRIPT_NAME}] 文本库保存失败`, error);
        }
    }

export { normalizeTextLibrarySlot, textLibraryDefaultText, textLibrarySlotText, syncActiveTextLibraryValues, loadTextLibrary, saveTextLibrary };
