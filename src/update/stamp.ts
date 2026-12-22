// @ts-nocheck
import { GITHUB_UPDATE_CONFIG } from '../config/app.ts';
import { settingsStorage } from '../host/storage.ts';
    function readUpdateCheckStamp() {
        try {
            const raw = settingsStorage()?.getItem(GITHUB_UPDATE_CONFIG.lastCheckStorageKey);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch (_) {
            return null;
        }
    }

    function writeUpdateCheckStamp(payload) {
        try {
            settingsStorage()?.setItem(GITHUB_UPDATE_CONFIG.lastCheckStorageKey, JSON.stringify({
                checkedAt: Date.now(),
                ...payload,
            }));
        } catch (_) {}
    }

    function isAutoUpdateThrottled() {
        const stamp = readUpdateCheckStamp();
        const checkedAt = Number(stamp?.checkedAt || 0);
        return checkedAt > 0 && (Date.now() - checkedAt) < GITHUB_UPDATE_CONFIG.checkIntervalMs;
    }

export { readUpdateCheckStamp, writeUpdateCheckStamp, isAutoUpdateThrottled };
