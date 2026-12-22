// @ts-nocheck
    // 辅助函数：兼容 string 与多模态 Array 结构的 message.content
    function getMsgText(m) {
        if (!m) return '';
        if (typeof m.content === 'string') return m.content;
        if (Array.isArray(m.content)) {
            return m.content.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('\n');
        }
        return '';
    }

    function setMsgText(m, newText) {
        if (!m) return;
        if (typeof m.content === 'string') {
            m.content = newText;
        } else if (Array.isArray(m.content)) {
            let replaced = false;
            m.content = m.content.map(p => {
                if (!replaced && p && typeof p.text === 'string') {
                    replaced = true;
                    return Object.assign({}, p, { text: newText });
                }
                return p;
            });
            if (!replaced) {
                m.content.push({ type: 'text', text: newText });
            }
        }
    }

export { getMsgText, setMsgText };
