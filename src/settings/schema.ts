// @ts-nocheck
import { SETTINGS_VERSION } from '../config/app.ts';
    const SETTINGS_SCHEMA = Object.freeze({
        // 核心总控（正文页顶部）
        pluginEnabled:                  { type: 'bool', def: true },
        extraInjectionEnabled:          { type: 'bool', def: true },
        autoBypassVertex:               { type: 'bool', def: true },

        // 正文思考与原生思考兼容（Session-ID 会话盐默认常驻锁定开启）
        hydrogenThinkingLevel:          { type: 'enum', values: ['auto', 'low', 'medium', 'high', 'xhigh'], def: 'low' },
        otherThinkingLevel:             { type: 'enum', values: ['auto', 'low', 'medium', 'high'], def: 'low' },
        sessionSaltEnabled:             { type: 'bool', def: true, locked: true },
        sanitizeThinkingConflict:       { type: 'bool', def: false },

        // 正文业务模块
        routingLevel:                   { type: 'enum', values: ['off', 'clean', 'demote'], def: 'demote' },
        jailbreakEnabled:               { type: 'bool', def: true },
        toolTransport:                  { type: 'bool', def: false },
        inputEscapeEnabled:             { type: 'bool', def: false },
        inputMode:                      { type: 'enum', values: ['json_escape', 'compact', 'hybrid_image', 'full_armor'], def: 'json_escape' },
        preserveTrailingPrefill:        { type: 'bool', def: true },

        // 插件页总控与策略
        externalPluginEnabled:          { type: 'bool', def: true },
        externalPluginOnly:             { type: 'bool', def: false },
        externalPluginPolicyMode:       { type: 'enum', values: ['follow', 'custom'], def: 'follow' },

        // 插件页独立覆写（当 externalPluginPolicyMode === 'custom' 时生效）
        pluginThinkingLevel:            { type: 'enum', values: ['follow', 'auto', 'low', 'medium', 'high', 'xhigh'], def: 'low' },
        pluginSessionSalt:              { type: 'enum', values: ['follow', 'on', 'off'], def: 'follow', locked: true },
        pluginSanitizeThinkingConflict: { type: 'enum', values: ['follow', 'on', 'off'], def: 'off' },
        pluginExtraInjection:           { type: 'enum', values: ['follow', 'on', 'off'], def: 'off' },
        externalPluginRoutingLevel:     { type: 'enum', values: ['follow', 'off', 'clean', 'demote'], def: 'clean' },
        externalPluginJailbreak:        { type: 'enum', values: ['follow', 'on', 'off'], def: 'on' },
        pluginInputMode:                { type: 'enum', values: ['follow', 'off', 'json_escape', 'compact', 'hybrid_image', 'full_armor'], def: 'off' },

        // 版本与 UI / 更新 / 入口字段
        settingsVersion:                { type: 'int', def: SETTINGS_VERSION },
        autoUpdateEnabled:              { type: 'bool', def: false },
        entryFloatingEnabled:           { type: 'bool', def: true },
        entryQrEnabled:                 { type: 'bool', def: true },
        entryMenuEnabled:               { type: 'bool', def: true },
    });

    function normalizeSchemaValue(spec, raw) {
        if (!spec) return raw;
        if (spec.locked) return spec.def;
        if (spec.type === 'bool') return typeof raw === 'boolean' ? raw : spec.def;
        if (spec.type === 'enum') return spec.values.includes(raw) ? raw : spec.def;
        if (spec.type === 'int') {
            const n = Number(raw);
            return Number.isInteger(n) && n > 0 ? n : spec.def;
        }
        return raw !== undefined ? raw : spec.def;
    }

    function buildDefaultsFromSchema(schema) {
        const out = {};
        for (const [key, spec] of Object.entries(schema)) {
            out[key] = spec.def;
        }
        return Object.freeze(out);
    }

    const DEFAULTS = buildDefaultsFromSchema(SETTINGS_SCHEMA);

export { SETTINGS_SCHEMA, normalizeSchemaValue, buildDefaultsFromSchema, DEFAULTS };
