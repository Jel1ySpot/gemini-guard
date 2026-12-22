// @ts-nocheck
import { runtime } from '../core/runtime.ts';
    function compactEncode(value, force = false) {
        const source = String(value ?? '');
        if (!force && !(runtime.settings.jailbreakEnabled !== false && runtime.settings.inputEscapeEnabled === true && runtime.settings.inputMode === 'compact')) return source;
        const protectedPattern = /(<[^>]*>|⟦U:[0-9a-fA-F\s]+⟧)/g;
        return source.split(protectedPattern).map(part => {
            if (!part || /^<[^>]*>$/.test(part) || /^⟦U:/.test(part)) return part;
            let block = [];
            let output = '';
            const flush = () => {
                if (!block.length) return;
                output += `⟦U:${block.join(' ')}⟧`;
                block = [];
            };
            for (const character of part) {
                const point = character.codePointAt(0);
                const latin = /^[A-Za-z]$/.test(character);
                const han = (point >= 0x3400 && point <= 0x4DBF)
                    || (point >= 0x4E00 && point <= 0x9FFF)
                    || (point >= 0xF900 && point <= 0xFAFF)
                    || (point >= 0x20000 && point <= 0x2EBEF)
                    || (point >= 0x30000 && point <= 0x323AF);
                if (latin || han) block.push(point.toString(16).toUpperCase());
                else { flush(); output += character; }
            }
            flush();
            return output;
        }).join('');
    }

export { compactEncode };
