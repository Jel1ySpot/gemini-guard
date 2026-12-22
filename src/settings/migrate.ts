// @ts-nocheck
import { SETTINGS_VERSION } from '../config/app.ts';
import { DEFAULTS, SETTINGS_SCHEMA, normalizeSchemaValue } from './schema.ts';
    function migrateSettings(saved) {
        if (!saved || typeof saved !== 'object') {
            return { migrated: true, settings: { ...DEFAULTS, settingsVersion: SETTINGS_VERSION } };
        }
        if (Number(saved.settingsVersion) >= SETTINGS_VERSION) {
            const next = {};
            for (const [key, spec] of Object.entries(SETTINGS_SCHEMA)) {
                next[key] = normalizeSchemaValue(spec, saved[key]);
            }
            next.settingsVersion = SETTINGS_VERSION;
            return { migrated: false, settings: next };
        }

        // 更新到当前版本（settingsVersion < SETTINGS_VERSION）时无视旧配置，强制按当前默认参数重置并保存
        return { migrated: true, settings: { ...DEFAULTS, settingsVersion: SETTINGS_VERSION } };
    }

export { migrateSettings };
