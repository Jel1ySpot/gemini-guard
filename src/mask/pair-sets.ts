// @ts-nocheck
import { CORE_NSFW_PAIRS } from './core-pairs.ts';
import { CONTEXTUAL_CROSSOVER_PAIRS } from './contextual-pairs.ts';
    const ALL_NSFW_PASS_PAIRS = CORE_NSFW_PAIRS.concat(CONTEXTUAL_CROSSOVER_PAIRS);
    // 仅用于回包/落盘还原，不在发包侧强制切分普通日常双字词（兼容修复 v4.4.6 提示词曾诱导的常见示例残留）
    const EXTRA_UNMASK_ONLY_PAIRS = [
        ['亲密', '亲-密'],
        ['肢体', '肢-体'],
        ['交融', '交-融'],
    ];

    // 检测当前消息块是否包含生理变量或 R18 语境特征
    const NSFW_CONTEXT_MARKER_RX =
        /敏感度|淫乱|开发度|润滑|性欲|情欲|快感|催眠|调教|羞耻|兴奋度|身体变量|肉体|私密|春药|发情|高潮|射精|内射|抽插|淫水|爱液|精液|小穴|肉棒|乳头|阴蒂|\u5c4c|\u5c44|\u808f|\u6deb\u8bed|\u6deb\u79fd/;

export { ALL_NSFW_PASS_PAIRS, EXTRA_UNMASK_ONLY_PAIRS, NSFW_CONTEXT_MARKER_RX };
