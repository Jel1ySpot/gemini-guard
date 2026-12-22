// @ts-nocheck
    function parseSemver(ver) {
        const match = String(ver || '').trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/i);
        if (!match) return null;
        return [Number(match[1]), Number(match[2]), Number(match[3])];
    }

    function compareSemver(a, b) {
        const pa = parseSemver(a);
        const pb = parseSemver(b);
        if (!pa || !pb) return 0;
        for (let i = 0; i < 3; i += 1) {
            if (pa[i] > pb[i]) return 1;
            if (pa[i] < pb[i]) return -1;
        }
        return 0;
    }

    function decodeBase64Utf8(b64) {
        const clean = String(b64 || '').replace(/\s+/g, '');
        if (!clean || typeof atob !== 'function') return '';
        const bin = atob(clean);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) {
            bytes[i] = bin.charCodeAt(i);
        }
        if (typeof TextDecoder === 'function') {
            return new TextDecoder('utf-8').decode(bytes);
        }
        let escaped = '';
        for (let i = 0; i < bytes.length; i += 1) {
            escaped += '%' + bytes[i].toString(16).padStart(2, '0');
        }
        return decodeURIComponent(escaped);
    }

export { parseSemver, compareSemver, decodeBase64Utf8 };
