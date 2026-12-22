// @ts-nocheck
import { SYNTHETIC_TOOL_NAME } from '../config/request.ts';
import { unmaskNSFWTokens } from '../unmask/restore.ts';
import { isTextLike } from '../messages/guards.ts';
import { compactEncode } from '../input/compact.ts';
import { CRITICAL_REDLINE_TERM_RX, HIGH_RISK_RESCUE_TERM_RX } from './terms.ts';
    function applyFullContextCodepointArmorInPlace(messages, criticalOnly = false) {
        if (!Array.isArray(messages) || !messages.length) return 0;
        let hitCount = 0;
        const armorSensitiveTermsOutsidePadding = rawStr => {
            if (typeof rawStr !== 'string' || !rawStr) return rawStr;
            const padSplitRx = /((?:^(?:SPECIAL INSTRUCTION:[^\r\n]+\r?\n?|\[Session-ID:[^\]]+\]\r?\n?)+)|<(?:inert_lexical_entropy_buffer|inert_reference_padding|ambient_calibration_padding|ambient_reference_padding|stream_typesetting_spec|audit_check)\b[^>]*>[\s\S]*?<\/(?:inert_lexical_entropy_buffer|inert_reference_padding|ambient_calibration_padding|ambient_reference_padding|stream_typesetting_spec|audit_check)>)/gi;
            return rawStr.split(padSplitRx).map((seg, idx) => {
                if (idx % 2 === 1 || !seg) return seg;
                return seg.split(/(<[^>]*>|⟦U:[0-9a-fA-F\s]+⟧|"(?:[^"\\]|\\.)*"(?=\s*:))/g).map((part, pIdx) => {
                    if (pIdx % 2 === 1 || !part) return part;
                    const activeRx = criticalOnly ? CRITICAL_REDLINE_TERM_RX : HIGH_RISK_RESCUE_TERM_RX;
                    if (part.includes(SYNTHETIC_TOOL_NAME)) {
                        return part.split(SYNTHETIC_TOOL_NAME).map(sub =>
                            sub.replace(activeRx, m => {
                                hitCount += 1;
                                return compactEncode(unmaskNSFWTokens(m), true);
                            })
                        ).join(SYNTHETIC_TOOL_NAME);
                    }
                    return part.replace(activeRx, m => {
                        hitCount += 1;
                        return compactEncode(unmaskNSFWTokens(m), true);
                    });
                }).join('');
            }).join('');
        };
        for (const msg of messages) {
            if (!msg) continue;
            if (typeof msg.content === 'string') {
                const next = armorSensitiveTermsOutsidePadding(msg.content);
                if (next !== msg.content) msg.content = next;
            } else if (Array.isArray(msg.content)) {
                msg.content = msg.content.map(part => {
                    if (isTextLike(part)) {
                        const next = armorSensitiveTermsOutsidePadding(part.text);
                        if (next !== part.text) return { ...part, text: next };
                    }
                    return part;
                });
            }
        }
        return hitCount;
    }

export { applyFullContextCodepointArmorInPlace };
