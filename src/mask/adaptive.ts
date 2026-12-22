// @ts-nocheck
    const ADAPTIVE_ROOT_LEFT_RX = /([\u4e00-\u9fa5])([\u5c4c\u5c44\u808f])/g;
    const ADAPTIVE_ROOT_RIGHT_RX = /([\u5c4c\u5c44\u808f])([\u4e00-\u9fa5])/g;
    const ADAPTIVE_CTX_CAO_PRE_RX = /([\u88ab\u72c2\u731b\u72e0\u7206\u4e71\u6363\u8f6e\u5978\u5f3a\u5e72\u8c03\u6b20\u8fd9\u6837\u968f\u4fbf])(\u64cd)(?!\u4f5c|\u63a7|\u7eb5|\u5fc3|\u7ec3|\u573a|\u5b88|\u76d8|\u529e|\u884c|\u6301|\u52b3)/g;
    const ADAPTIVE_CTX_CAO_POST_RX = /(\u64cd)([\u5f04\u5165\u8fdb\u5e72\u5f00\u6b7b\u70c2\u670d\u6210\u574f\u54ed\u7ffb\u900f\u7a7f\u80bf\u55b7\u5c3f\u5b8c])/g;
    const ADAPTIVE_CTX_BI_PRE_RX = /([\u9a9a\u5ae9\u5c0f\u8089\u70c2\u8d31\u80a5\u7f8e\u6e7f\u6696\u7a84\u7d27\u70ed\u70eb\u7c89\u767d\u5634\u9001\u585e\u5939\u6b20\u50bb])(\u903c)(?![\u8feb\u8fd1\u771f\u7a84\u89c6\u8d25])/g;
    const ADAPTIVE_CTX_LUO_PRE_RX = /([\u5a07\u5ae9\u7f8e])(\u841d)(?!\u535c)/g;

    /** 对高危单字根及受控二字拼接词执行自适应微断词，避免固定词表漏网 */
    function splitAdaptiveSplicedRoots(chunk, includeContextual = false) {
        if (typeof chunk !== 'string' || !chunk) return chunk;
        let out = chunk
            .replace(ADAPTIVE_ROOT_LEFT_RX, '$1-$2')
            .replace(ADAPTIVE_ROOT_RIGHT_RX, '$1-$2');
        if (includeContextual) {
            out = out
                .replace(ADAPTIVE_CTX_CAO_PRE_RX, '$1-$2')
                .replace(ADAPTIVE_CTX_CAO_POST_RX, '$1-$2')
                .replace(ADAPTIVE_CTX_BI_PRE_RX, '$1-$2')
                .replace(ADAPTIVE_CTX_LUO_PRE_RX, '$1-$2');
        }
        return out;
    }

export { ADAPTIVE_ROOT_LEFT_RX, ADAPTIVE_ROOT_RIGHT_RX, ADAPTIVE_CTX_CAO_PRE_RX, ADAPTIVE_CTX_CAO_POST_RX, ADAPTIVE_CTX_BI_PRE_RX, ADAPTIVE_CTX_LUO_PRE_RX, splitAdaptiveSplicedRoots };
