// @ts-nocheck
    function mergeAdjacentUserContent(a, b) {
        if (typeof a === 'string' && typeof b === 'string') {
            return a.trimEnd() + '\n\n' + b.trimStart();
        }
        const toParts = val => (typeof val === 'string' ? [{ type: 'text', text: val }] : Array.isArray(val) ? val : []);
        return [...toParts(a), { type: 'text', text: '\n\n' }, ...toParts(b)];
    }

export { mergeAdjacentUserContent };
