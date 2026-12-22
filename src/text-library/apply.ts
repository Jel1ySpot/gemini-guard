// @ts-nocheck
import { prependSystemPromptLibrary, replaceTextLibraryMarkers } from './markers.ts';
import { isTextLike } from '../messages/guards.ts';
    function applyTextLibraryMarkers(messages, opts = null) {
        const stats = { promptMatches: 0, userMatches: 0, totalMatches: 0, messages: 0 };
        const replacements = { user: null };
        if (!Array.isArray(messages)) return stats;
        prependSystemPromptLibrary(messages, stats, opts);
        for (const message of messages) {
            let changed = false;
            if (typeof message?.content === 'string') {
                const before = message.content;
                message.content = replaceTextLibraryMarkers(before, stats, replacements, opts);
                changed = message.content !== before;
            } else if (Array.isArray(message?.content)) {
                const before = JSON.stringify(message.content);
                message.content = message.content.map(part => {
                    if (typeof part === 'string') return replaceTextLibraryMarkers(part, stats, replacements, opts);
                    if (isTextLike(part)) return { ...part, text: replaceTextLibraryMarkers(part.text, stats, replacements, opts) };
                    return part;
                });
                changed = JSON.stringify(message.content) !== before;
            }
            if (changed) stats.messages += 1;
        }
        return stats;
    }


export { applyTextLibraryMarkers };
