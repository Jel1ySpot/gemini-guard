// @ts-nocheck
import { SETTINGS_VERSION } from '../config/app.ts';
import { runtime } from '../core/runtime.ts';
    function policySnapshotCopy(policy) {
        if (!policy || typeof policy !== 'object') return null;
        return {
            ...policy,
            thinkingPlan: policy.thinkingPlan ? { ...policy.thinkingPlan } : null,
        };
    }

    function buildSummaryFromPolicy(policy, modelCtx, rawEstimatedInputTokens, finalEstimatedInputTokens, extra = {}) {
        return {
            policy: policySnapshotCopy(policy),
            bypassed: Boolean(policy?.bypassed),
            bypassReason: policy?.bypassReason || '',
            maintenanceMode: Boolean(policy?.maintenanceMode),
            thinkingLevelApplied: policy?.thinkingPlan?.level || 'auto',
            sessionSaltApplied: Boolean(policy?.thinkingPlan?.sessionSalt),
            sanitizeThinkingConflictApplied: Boolean(policy?.thinkingPlan?.sanitizeThinkingConflict),
            routingLevelApplied: policy?.routingLevel || 'off',
            jailbreakApplied: Boolean(policy?.jailbreak),
            extraInjectionApplied: Boolean(policy?.extraInjection),
            inputModeApplied: policy?.inputMode || 'off',
            toolPlusArmorInjected: Boolean(policy?.useToolTransport && !policy?.isGoogleNative && !policy?.bypassed),
            settingsVersion: runtime.settings.settingsVersion || SETTINGS_VERSION,
            modelProfile: modelCtx?.profile || '4a',
            detectedModel: modelCtx?.detectedModel || '',
            geminiFamily: modelCtx?.geminiFamily || 'unknown',
            requestTier: policy?.tier || 'story',
            inputMode: policy?.inputMode || 'off',
            outputMode: policy?.useToolTransport ? 'tool' : 'plain',
            outputArmor: Boolean(policy?.tier !== 'baibai_query_rewrite' && !policy?.isGoogleNative && !policy?.bypassed),
            transportBypassReason: policy?.transportBypassReason || '',
            rawEstimatedInputTokens: rawEstimatedInputTokens || 0,
            estimatedInputTokens: finalEstimatedInputTokens || 0,
            pluginAddedInputTokens: Math.max(0, (finalEstimatedInputTokens || 0) - (rawEstimatedInputTokens || 0)),
            actualInputTokens: null,
            cachedInputTokens: null,
            actualOutputTokens: null,
            ...extra,
        };
    }

export { policySnapshotCopy, buildSummaryFromPolicy };
