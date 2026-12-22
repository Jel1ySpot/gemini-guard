// @ts-nocheck
import { SCRIPT_NAME, SETTINGS_KEY, SETTINGS_VERSION } from '../config/app.ts';
import { DEFAULTS, SETTINGS_SCHEMA, normalizeSchemaValue } from './schema.ts';
import { runtime } from '../core/runtime.ts';
import { settingsStorage } from '../host/storage.ts';
import { migrateSettings } from './migrate.ts';
    function loadSettings() {
        let shouldPersist = false;
        try {
            const raw = settingsStorage()?.getItem(SETTINGS_KEY);
            if (raw) {
                const saved = JSON.parse(raw);
                const res = migrateSettings(saved);
                runtime.settings = res.settings;
                shouldPersist = res.migrated;
            } else {
                runtime.settings = { ...DEFAULTS, settingsVersion: SETTINGS_VERSION };
                shouldPersist = true;
            }
        } catch (error) {
            console.warn('[' + SCRIPT_NAME + '] settings load failed', error);
            runtime.settings = { ...DEFAULTS, settingsVersion: SETTINGS_VERSION };
            shouldPersist = true;
        }
        normalizeModes();
        if (shouldPersist) {
            try {
                settingsStorage()?.setItem(SETTINGS_KEY, JSON.stringify({ ...runtime.settings }));
            } catch (_) {}
        }
    }

    function saveSettings() {
        normalizeModes();
        try {
            settingsStorage()?.setItem(SETTINGS_KEY, JSON.stringify({ ...runtime.settings }));
        } catch (error) {
            console.warn(`[${SCRIPT_NAME}] 设置保存失败`, error);
        }
    }

    function normalizeModes() {
        const normalized = {};
        for (const [key, spec] of Object.entries(SETTINGS_SCHEMA)) {
            normalized[key] = normalizeSchemaValue(spec, runtime.settings?.[key]);
        }
        if (!normalized.entryFloatingEnabled && !normalized.entryQrEnabled && !normalized.entryMenuEnabled) {
            normalized.entryFloatingEnabled = true;
        }
        runtime.settings = normalized;
    }
export { loadSettings, saveSettings, normalizeModes };
