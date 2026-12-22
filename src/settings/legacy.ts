// @ts-nocheck
    function applyLegacyExternalPluginMode(target, legacyMode) {
        if (!target || typeof target !== 'object') return target;
        if (legacyMode === 'route_only') {
            target.externalPluginPolicyMode = 'custom';
            target.externalPluginRoutingLevel = 'follow';
            target.externalPluginJailbreak = 'off';
            target.pluginExtraInjection = 'off';
            target.pluginThinkingLevel = 'low';
            target.pluginSessionSalt = 'follow';
            target.pluginSanitizeThinkingConflict = 'follow';
            target.pluginInputMode = 'follow';
        } else {
            target.externalPluginPolicyMode = 'follow';
            target.externalPluginRoutingLevel = 'follow';
            target.externalPluginJailbreak = 'follow';
            target.pluginExtraInjection = 'follow';
            target.pluginThinkingLevel = 'follow';
            target.pluginSessionSalt = 'follow';
            target.pluginSanitizeThinkingConflict = 'follow';
            target.pluginInputMode = 'follow';
        }
        return target;
    }

export { applyLegacyExternalPluginMode };
