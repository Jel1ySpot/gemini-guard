// @ts-nocheck
    function isOwnTool(name, expected) {
        if (typeof name !== 'string' || typeof expected !== 'string' || !name || !expected) return false;
        return name === expected || name.slice(name.lastIndexOf(':') + 1) === expected;
    }

    function isTextLike(contentPart) {
        return contentPart && typeof contentPart === 'object' && contentPart.type === 'text' && typeof contentPart.text === 'string';
    }

export { isOwnTool, isTextLike };
