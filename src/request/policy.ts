// @ts-nocheck
import { resolveThinkingPlan } from './thinking.ts';
    function resolvePolicyForRequest(settings, tier, modelCtx, reqShape = {}) {
        if (reqShape.bypassed) {
            return Object.freeze({
                tier,
                bypassed: true,
                bypassReason: String(reqShape.bypassReason || 'bypassed'),
                isGoogleNative: Boolean(reqShape.isGoogleNative),
                maintenanceMode: false,
                thinkingPlan: Object.freeze({
                    level: 'auto',
                    nativeLevel: '',
                    openAiReasoningEffort: '',
                    clearEffortParam: false,
                    headerMode: '',
                    keepExisting: true,
                    sessionSalt: false,
                    sanitizeThinkingConflict: false,
                }),
                routingLevel: 'off',
                cleanRoute: false,
                demoteSystem: false,
                normalizePreHistoryAst: false,
                jailbreak: false,
                applyMask: false,
                extraInjection: false,
                inputMode: 'off',
                useToolTransport: false,
                transportBypassReason: String(reqShape.bypassReason || 'bypassed'),
                preservePrefill: false,
            });
        }

        const isPlugin = tier !== 'story';
        const useCustomPlugin = isPlugin && settings.externalPluginPolicyMode === 'custom';
        const pickFollow = (overrideVal, mainVal) => (useCustomPlugin && overrideVal !== 'follow') ? overrideVal : mainVal;
        const pickFollowBool = (overrideVal, mainVal) => (useCustomPlugin && overrideVal !== 'follow') ? overrideVal === 'on' : mainVal;

        const mainRawLevel = modelCtx?.matchedProfile ? settings.hydrogenThinkingLevel : settings.otherThinkingLevel;
        const rawLevel = pickFollow(settings.pluginThinkingLevel, mainRawLevel);
        // Session-ID 会话盐默认常驻强制开启，不可关闭
        const rawSalt = true;
        const rawSanitizeConflict = pickFollowBool(
            settings.pluginSanitizeThinkingConflict,
            settings.sanitizeThinkingConflict !== false
        );
        const thinkingPlan = Object.freeze(
            resolveThinkingPlan(rawLevel, rawSalt, rawSanitizeConflict, modelCtx, String(reqShape.srcLower || '').toLowerCase())
        );

        let routingLevel = pickFollow(settings.externalPluginRoutingLevel, settings.routingLevel);
        let jailbreak = pickFollowBool(settings.externalPluginJailbreak, settings.jailbreakEnabled !== false);
        let extraInjection = pickFollowBool(settings.pluginExtraInjection, settings.extraInjectionEnabled !== false);

        const mainEffectiveInputMode = settings.inputEscapeEnabled === true ? settings.inputMode : 'off';
        let inputMode = pickFollow(settings.pluginInputMode, mainEffectiveInputMode);

        let useToolTransport = false;
        let transportBypassReason = 'transport-disabled';
        if (!isPlugin && !reqShape.isGoogleNative && settings.toolTransport === true) {
            if (reqShape.toolDecision?.enabled === true) {
                useToolTransport = true;
                transportBypassReason = '';
            } else {
                transportBypassReason = reqShape.toolDecision?.reason || 'transport-blocked';
            }
        } else if (isPlugin) {
            transportBypassReason = 'non-story-payload';
        } else if (reqShape.isGoogleNative && settings.toolTransport === true) {
            transportBypassReason = 'google-native-maintenance';
        }

        let preservePrefill = !isPlugin && !reqShape.isGoogleNative && settings.preserveTrailingPrefill === true;

        // 破甲关闭时，旗下 3 项子工具（工具抗截断 / 输入转义 / 尾部预填充）同步禁用
        if (!jailbreak) {
            if (!isPlugin && settings.toolTransport === true) {
                transportBypassReason = 'jailbreak-disabled';
            }
            useToolTransport = false;
            inputMode = 'off';
            preservePrefill = false;
        }

        // 协议与请求类型安全降级矩阵（统一收口）
        let maintenanceMode = false;
        if (reqShape.isGoogleNative) {
            maintenanceMode = true;
            routingLevel = routingLevel === 'off' ? 'off' : 'clean';
            extraInjection = false;
            useToolTransport = false;
            if (settings.toolTransport === true) transportBypassReason = 'google-native-maintenance';
            inputMode = 'off';
            preservePrefill = false;
        } else if (tier === 'baibai_query_rewrite') {
            extraInjection = false;
            if (inputMode === 'compact' || inputMode === 'full_armor') {
                inputMode = 'json_escape';
            } else if (inputMode === 'hybrid_image') {
                inputMode = 'off';
            }
            if (routingLevel === 'demote' && modelCtx?.geminiFamily === 'no') {
                routingLevel = 'clean';
            }
        }

        return Object.freeze({
            tier,
            bypassed: false,
            bypassReason: '',
            isGoogleNative: Boolean(reqShape.isGoogleNative),
            maintenanceMode,
            thinkingPlan,
            routingLevel,
            cleanRoute: routingLevel !== 'off',
            demoteSystem: routingLevel === 'demote',
            normalizePreHistoryAst: routingLevel === 'demote',
            jailbreak,
            applyMask: jailbreak,
            extraInjection,
            inputMode,
            useToolTransport,
            transportBypassReason,
            preservePrefill,
        });
    }

export { resolvePolicyForRequest };
