// @ts-nocheck
    function stripLeakedInjectedArtifacts(str) {
        if (typeof str !== 'string' || !str) return str;
        let out = str;
        if (
            out.includes('inert_lexical_entropy_buffer') ||
            out.includes('inert_reference_padding') ||
            out.includes('ambient_calibration_padding') ||
            out.includes('ambient_reference_padding') ||
            out.includes('stream_typesetting_spec') ||
            out.includes('<audit_check>') ||
            out.includes('</latest_input>') ||
            out.includes('[Session-ID:') ||
            out.includes('SPECIAL INSTRUCTION: think silently')
        ) {
            out = out
                .replace(/<inert_lexical_entropy_buffer\b[^>]*>[\s\S]*?<\/inert_lexical_entropy_buffer>\s*/gi, '')
                .replace(/<inert_reference_padding\b[^>]*>[\s\S]*?<\/inert_reference_padding>\s*/gi, '')
                .replace(/<ambient_calibration_padding\b[^>]*>[\s\S]*?<\/ambient_calibration_padding>\s*/gi, '')
                .replace(/<ambient_reference_padding\b[^>]*>[\s\S]*?<\/ambient_reference_padding>\s*/gi, '')
                .replace(/<stream_typesetting_spec\b[^>]*>[\s\S]*?<\/stream_typesetting_spec>\s*/gi, '')
                .replace(/<audit_check\b[^>]*>[\s\S]*?<\/audit_check>\s*/gi, '')
                .replace(/<\/?latest_input>\s*/gi, '')
                .replace(/^\[Session-ID:\s*[^\]]+\]\s*\r?\n?/gm, '')
                .replace(/^SPECIAL INSTRUCTION:\s*think silently if needed\.\s*EFFORT LEVEL:\s*[0-9.]+\.\s*\r?\n?/gm, '');
        }
        return out;
    }

export { stripLeakedInjectedArtifacts };
