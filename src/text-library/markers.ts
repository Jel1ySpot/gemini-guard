// @ts-nocheck
import { SYSTEM_PROMPT_INSERTED } from '../config/request.ts';
import { runtime } from '../core/runtime.ts';
import { promptLibraryText, userInputLibraryText } from './slices.ts';
import { wrapIsolatedSystemPadding, wrapIsolatedUserPadding } from './padding.ts';
import { getMsgText } from '../messages/content.ts';
    function textLibraryMarkerInfo(rawName) {
        const name = String(rawName || '').trim();
        if (name === 'LATEST_USER_INPUT' || name === 'USER_INPUT_LIBRARY' || name === '\u5360\u4f4d2') return { kind: 'user', name };
        return null;
    }

    function replaceTextLibraryMarkers(content, stats, replacements, opts = null) {
        if (typeof content !== 'string') return content;
        const enabled = opts ? opts.extraInjection === true : runtime.settings.extraInjectionEnabled !== false;
        const replace = (whole, rawName) => {
            const info = textLibraryMarkerInfo(rawName);
            if (!info) return whole;
            if (!enabled) return whole;
            if (replacements.user === null) {
                const rawUserFiller = userInputLibraryText(opts);
                replacements.user = rawUserFiller ? wrapIsolatedUserPadding(rawUserFiller, opts?.forArchiveTask === true) : '';
            }
            const replacement = replacements.user;
            if (!replacement) return whole;
            stats.userMatches += 1;
            stats.totalMatches += 1;
            return replacement;
        };
        let result = content.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, replace);
        return result.replace(/\[\\_([^\]]+?)\\_\]/g, replace);
    }

    function hasExistingLargeHeadNovel(messages) {
        if (!Array.isArray(messages)) return false;
        const limit = Math.min(messages.length, 6);
        for (let i = 0; i < limit; i++) {
            const txt = getMsgText(messages[i]);
            if (txt && (txt.includes('冬马和纱，很讨厌天空') || (messages[i].role === 'user' && txt.length >= 10000 && !txt.includes('<history>') && !txt.includes('<interaction_history>')))) {
                return true;
            }
        }
        return false;
    }

    function prependSystemPromptLibrary(messages, stats, opts = null) {
        const enabled = opts ? opts.extraInjection === true : runtime.settings.extraInjectionEnabled !== false;
        if (!Array.isArray(messages) || !enabled) return;
        const alreadyHasNovel = typeof opts?.existingLargeHeadNovel === 'boolean'
            ? opts.existingLargeHeadNovel
            : hasExistingLargeHeadNovel(messages);
        if (alreadyHasNovel) {
            stats.promptMatches += 1;
            return;
        }
        const message = messages.find(item => item?.role === 'system');
        if (!message || message[SYSTEM_PROMPT_INSERTED]) return;
        const rawPrefix = promptLibraryText(opts);
        if (!rawPrefix) return;
        const isolatedBlock = wrapIsolatedSystemPadding(rawPrefix, opts?.forArchiveTask === true);
        // 放在 system 核心身份指令之后（而非压在第一行抢占首因注意力），既保留完整稀释权重，又杜绝模型误以为自己在写超现实静物小说
        if (typeof message.content === 'string') {
            message.content = message.content + '\n\n' + isolatedBlock;
        } else if (Array.isArray(message.content)) {
            message.content = [...message.content, { type: 'text', text: '\n\n' + isolatedBlock }];
        } else {
            message.content = (message.content == null ? '' : `${String(message.content)}\n\n`) + isolatedBlock;
        }
        message[SYSTEM_PROMPT_INSERTED] = true;
        stats.promptMatches += 1;
        stats.totalMatches += 1;
        stats.messages += 1;
    }

export { textLibraryMarkerInfo, replaceTextLibraryMarkers, hasExistingLargeHeadNovel, prependSystemPromptLibrary };
