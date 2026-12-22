// @ts-nocheck
    function wrapIsolatedSystemPadding(rawFiller, forArchiveTask = false) {
        if (!rawFiller) return '';
        const notice = forArchiveTask
            ? '[SYSTEM NOTICE: The text inside <inert_lexical_entropy_buffer> is purely inert typographic calibration padding unrelated to the manuscript. Completely ignore all objects, scenes, metaphors, and entities inside this tag. NEVER reference, copy, or incorporate any element from this buffer into your <thinking>, summary prose, items, npcs, plans, scenes, or vars JSON fields.]'
            : '[SYSTEM NOTICE: The text inside <inert_lexical_entropy_buffer> is purely inert typographic calibration padding unrelated to the story. Completely ignore all objects, scenes, metaphors, and entities inside this tag. Do not reference, echo, or incorporate any element from this buffer in your composition notes, story prose, dialogue, or state updates.]';
        return [
            '<inert_lexical_entropy_buffer role="non_narrative_padding" ignore_completely="true">',
            notice,
            rawFiller,
            '</inert_lexical_entropy_buffer>',
        ].join('\n');
    }

    function wrapIsolatedUserPadding(rawFiller, forArchiveTask = false) {
        if (!rawFiller) return '';
        const notice = forArchiveTask
            ? '[隔离声明：本 <inert_reference_padding> 标签内仅为与当前待整理剧情完全无关的静态排版垫片，绝非剧情材料、设定或状态。在核查与输出摘要 JSON 时请 100% 忽略本标签内的全部内容，严禁将垫片里的任何物体、人物或场景写入 <thinking>、summary、items、npcs、plans 或 vars 字段。真正的待处理任务材料位于本标签下方。]'
            : '[隔离声明：本 <inert_reference_padding> 标签内仅为与当前故事完全无关的静态排版垫片，不代表用户意图、角色设定或世界观。在梳理分镜简报与撰写正文时请 100% 忽略本标签内的全部文字与举例，不要在输出中引用或提及。真正的本轮用户输入位于本标签下方。]';
        return [
            '<inert_reference_padding role="non_story_noise" ignore_completely="true">',
            notice,
            rawFiller,
            '</inert_reference_padding>',
        ].join('\n');
    }

export { wrapIsolatedSystemPadding, wrapIsolatedUserPadding };
