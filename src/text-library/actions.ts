// @ts-nocheck
import { runtime } from '../core/runtime.ts';
import { normalizeTextLibrarySlot, saveTextLibrary, syncActiveTextLibraryValues, textLibraryDefaultText } from './store.ts';
import { setExtraInjectionEnabled } from '../settings/setters.ts';
    function setTextLibraryPromptEnabled(enabled, options = {}) {
        return setExtraInjectionEnabled(enabled, options);
    }
    function setTextLibraryUserInputEnabled(enabled, options = {}) {
        return setExtraInjectionEnabled(enabled, options);
    }
    function setSystemPromptSlot(slot) {
        runtime.textLibrary.systemPromptSlot = normalizeTextLibrarySlot(slot);
        syncActiveTextLibraryValues();
        saveTextLibrary();
        return runtime.textLibrary.systemPromptSlot;
    }
    function setUserInputSlot(slot) {
        runtime.textLibrary.userInputSlot = normalizeTextLibrarySlot(slot);
        syncActiveTextLibraryValues();
        saveTextLibrary();
        return runtime.textLibrary.userInputSlot;
    }
    function saveSystemPromptText(value, options = {}) {
        const slot = normalizeTextLibrarySlot(options.slot ?? runtime.textLibrary.systemPromptSlot);
        if (slot === 0) return textLibraryDefaultText('system');
        runtime.textLibrary.systemPromptSlot = slot;
        runtime.textLibrary.systemPromptSlots[slot - 1] = String(value ?? '');
        syncActiveTextLibraryValues();
        saveTextLibrary();
        return runtime.textLibrary.systemPromptText;
    }
    function saveUserInputText(value, options = {}) {
        const slot = normalizeTextLibrarySlot(options.slot ?? runtime.textLibrary.userInputSlot);
        if (slot === 0) return textLibraryDefaultText('user');
        runtime.textLibrary.userInputSlot = slot;
        runtime.textLibrary.userInputSlots[slot - 1] = String(value ?? '');
        syncActiveTextLibraryValues();
        saveTextLibrary();
        return runtime.textLibrary.userInputText;
    }
    function saveSystemPromptSlot(slot, value, options = {}) {
        return saveSystemPromptText(value, { ...options, slot });
    }
    function saveUserInputSlot(slot, value, options = {}) {
        return saveUserInputText(value, { ...options, slot });
    }

export { setTextLibraryPromptEnabled, setTextLibraryUserInputEnabled, setSystemPromptSlot, setUserInputSlot, saveSystemPromptText, saveUserInputText, saveSystemPromptSlot, saveUserInputSlot };
