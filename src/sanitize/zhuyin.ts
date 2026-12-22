// @ts-nocheck
    // 3. 注音符号与零宽字符逆向还原器
    const REVERSE_ZHUYIN_MAP = {
        'ㄨㄟˋ ㄔㄥˊ ㄋㄧㄢˊ': '未成年',
        'ㄕㄠˇ ㄋㄩˇ': '少女',
        'ㄌㄨㄛˊ ㄌㄧˇ': '萝莉',
        'ㄔㄨ ㄓㄨㄥ': '初中',
        'ㄍㄠ ㄓㄨㄥ': '高中',
        'ㄓㄨㄥ ㄒㄩㄝˊ': '中学',
        'ㄋㄧㄢˊ ㄑㄧㄥ': '年轻',
        'ㄒㄧㄠˇ': '小',
        'ㄕㄠˇ': '少',
        'ㄙㄨㄟˋ': '岁',
        'ㄧㄡˋ': '幼',
        'ㄊㄨㄥˊ': '童',
        'ㄇㄟˋ': '妹',
        'ㄉㄧˋ': '弟',
        'ㄏㄞˊ': '孩',
    };
    const REVERSE_ZHUYIN_KEYS = Object.keys(REVERSE_ZHUYIN_MAP).sort((a, b) => b.length - a.length);
    const ZHUYIN_SEP = '[ \\u00A0\\u3000\\u200B]*';
    const escRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const TOLERANT_ZHUYIN_RX = new RegExp(
        REVERSE_ZHUYIN_KEYS.map(k =>
            '(' + k.split(' ').map(syl => Array.from(syl).map(escRx).join('\\u200B*')).join(ZHUYIN_SEP) + ')'
        ).join('|'),
        'g'
    );

    function restoreBopomofoAndZeroWidth(text) {
        if (typeof text !== 'string' || !text) return text;
        let out = text;
        if (/[ㄅ-ㄯㆠ-ㆿ]/.test(out)) {
            out = out.replace(TOLERANT_ZHUYIN_RX, (match, ...groups) => {
                for (let i = 0; i < REVERSE_ZHUYIN_KEYS.length; i++) {
                    if (groups[i] !== undefined) return REVERSE_ZHUYIN_MAP[REVERSE_ZHUYIN_KEYS[i]];
                }
                return match;
            });
        }
        return out.replace(/[\u200B-\u200D\uFEFF]/g, '');
    }

export { REVERSE_ZHUYIN_MAP, REVERSE_ZHUYIN_KEYS, ZHUYIN_SEP, escRx, TOLERANT_ZHUYIN_RX, restoreBopomofoAndZeroWidth };
