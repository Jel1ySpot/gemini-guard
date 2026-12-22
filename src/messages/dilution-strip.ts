// @ts-nocheck
    function stripDilutionPlaceholdersInPlace(messages) {
        if (!Array.isArray(messages)) return false;
        let touched = false;
        const cleanStr = s => s
            .replace(/\{\{\s*(?:LATEST_USER_INPUT|USER_INPUT_LIBRARY|\u5360\u4f4d2)\s*\}\}\s*\r?\n*/g, '')
            .replace(/\[_\s*(?:LATEST_USER_INPUT|USER_INPUT_LIBRARY|\u5360\u4f4d2)\s*_\]\s*\r?\n*/g, '');
        for (let i = 0; i < messages.length; i++) {
            const msg = messages[i];
            if (!msg || typeof msg !== 'object') continue;
            if (typeof msg.content === 'string') {
                const next = cleanStr(msg.content);
                if (next !== msg.content) {
                    msg.content = next;
                    touched = true;
                }
            } else if (Array.isArray(msg.content)) {
                msg.content = msg.content.map(part => {
                    if (typeof part === 'string') {
                        const next = cleanStr(part);
                        if (next !== part) touched = true;
                        return next;
                    }
                    if (part && typeof part === 'object' && typeof part.text === 'string') {
                        const next = cleanStr(part.text);
                        if (next !== part.text) {
                            touched = true;
                            return { ...part, text: next };
                        }
                    }
                    return part;
                });
            } else if (Array.isArray(msg.parts)) {
                msg.parts = msg.parts.map(part => {
                    if (part && typeof part === 'object' && typeof part.text === 'string') {
                        const next = cleanStr(part.text);
                        if (next !== part.text) {
                            touched = true;
                            return { ...part, text: next };
                        }
                    }
                    return part;
                });
            }
        }
        return touched;
    }

    function stripDilutionPlaceholdersFromBody(body) {
        if (!body || typeof body !== 'object') return false;
        let changed = false;
        if (Array.isArray(body.messages) && stripDilutionPlaceholdersInPlace(body.messages)) changed = true;
        if (Array.isArray(body.contents) && stripDilutionPlaceholdersInPlace(body.contents)) changed = true;
        if (body.systemInstruction && stripDilutionPlaceholdersInPlace([body.systemInstruction])) changed = true;
        return changed;
    }

export { stripDilutionPlaceholdersInPlace, stripDilutionPlaceholdersFromBody };
