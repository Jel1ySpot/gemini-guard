// @ts-nocheck
    const ARGON_NATIVE_HIGH_HEADER = 'SPECIAL INSTRUCTION: think silently if needed. EFFORT LEVEL: 1.00.';
    const ARGON_NATIVE_LOW_HEADER = 'SPECIAL INSTRUCTION: think silently if needed. EFFORT LEVEL: 0.05.';
    function resolveArgonEffortHeader(effortMode) {
        if (effortMode === 'high') return ARGON_NATIVE_HIGH_HEADER;
        if (effortMode === 'low') return ARGON_NATIVE_LOW_HEADER;
        return '';
    }

export { ARGON_NATIVE_HIGH_HEADER, ARGON_NATIVE_LOW_HEADER, resolveArgonEffortHeader };
