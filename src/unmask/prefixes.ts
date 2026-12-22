// @ts-nocheck
import { ALL_NSFW_PASS_PAIRS } from '../mask/pair-sets.ts';
    const { MASKED_PROPER_PREFIXES, MAX_MASKED_PREFIX_LEN } = (function () {
        const set = new Set();
        let maxLen = 0;
        for (let i = 0; i < ALL_NSFW_PASS_PAIRS.length; i++) {
            const masked = ALL_NSFW_PASS_PAIRS[i][1];
            for (let len = 1; len < masked.length; len++) {
                set.add(masked.slice(0, len));
                if (len > maxLen) maxLen = len;
            }
        }
        return { MASKED_PROPER_PREFIXES: set, MAX_MASKED_PREFIX_LEN: maxLen || 6 };
    })();

    const STREAM_TAIL_HOLD_RX = /(?:(?<!-)(?:1[0-7]|[一二三四五六七八九]|十[一二三四五六七]?[二三四五六七八]?)-(?:\s*[岁歲周]?)?|(?<!-)(?:ロ|ショ|フェ|パイ|オナ|レイ)-(?:[ァ-ヶー]{0,4})?|(?<!-)(?:未\s*|幼\s*[儿稚]?|小\s*学?|初|高|国|萝|羅|正|雌\s*小?|女|男|恋|戀|稚|含\s*苞?|尚\s*未?|年\s*方?|童\s*[颜养]?|合\s*法?|福\s*利?|援|卖|賣|嫖|雏|雛|强\s*行?|霸\s*王?|药|藥|睡|酒\s*后?|近\s*[亲親]?|同\s*[母父]?|养\s*父?|师\s*徒?|恶|惡|苗|処|痴|強|輪|獣|催\s*眠?|中|絶|潮|迷|蒙\s*汗?|催\s*情?|昏\s*睡?|诱|誘|轮|輪|强|強|奸|姦|性|乱|亂|(?:父|母|兄|姐|叔|爷|公)\s*[女子妹弟侄孙媳]?|下|捡|撿|囚|监|監|绑|綁|肉\s*体?|母\s*狗?|破|处\s*女?|處\s*女?|人|兽|獸|虐|肢|分|碎|斩|斬|凌|自|割|越|精|失|窒|掐|扼|灌|学\s*校?)-(?:[^\n\r，。！？、；：“”‘’（）【】《》,.!?;:()\[\]{}]{0,6})|(?:[\u4e00-\u9fa5]-){1,6}|\b(?:pe|cs|lo|sh|und|min|pre[-\s]*te|pre|te|chi|kin|ele|mid|hi|(?:(?:school|little|young)\s*)?(?:gi|bo)|ag|rap|non-\s*co|non\u2060?|mo|sex|dru|roo|aph|kid|en|de|di|in|be|zo|ne|su|se|NS|N-S?-?F?-?|RB|ja|un|cu|cum|pu|co|fu|sl|wh|bl|blow|ha|hand|fo|foot|cr|cream|ga|gang|fe|ma|or|ej|bo|bd|to|as|st|ny|hy|mi|br|ah|bu|sa|pr|tr|sn|go|hu|im)\u2060?-[A-Za-z0-9\s\u2060-]{0,18}|\b(?:non-\s*[cC]?[oO]?|mi-nd[-\s]*[A-Za-z]{0,8}|G-|[3-9]-|群-))$/i;

export { MASKED_PROPER_PREFIXES, MAX_MASKED_PREFIX_LEN, STREAM_TAIL_HOLD_RX };
