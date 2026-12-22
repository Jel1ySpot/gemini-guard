# 双马尾插件 · Gemini Guard（Pi Bot 版）

将 `st-4a-guard.js`（原 SillyTavern 前端脚本 v4.5.0）改写为 [Pi Bot](https://jel1yspot.github.io/pi-bot/llms-full.txt) API v1 插件的 TypeScript / Bun 实现。

## 功能对照

| 原插件功能 | Pi Bot 实现 |
| --- | --- |
| 双马尾控制台面板 | React + Pi Bot 主题变量实现的侧栏独立页面（与内置 bot-inbox 同款视觉/交互风格）+ 输入框快捷按钮 + 可拖动悬浮球，三者均可由「悬浮窗设置」单独开关；完整复刻正文 / 插件 / 日志 / 悬浮窗设置 / 自动更新标签页，并新增「文本库」编辑页 |
| 模型识别（Gemini 4A/4H/4C/4N/3.8F） | 通过 `model-service` 的提供方配置与模型名识别，状态卡显示当前架构 |
| 思考等级 / 原生思考兼容 / Session-ID | 写入 `options.reasoning`、内置算力头 `EFFORT LEVEL`、`[Session-ID: SID_xxx]`，并清理冲突采样参数与强制输出上限 |
| 防路由（关 / 1 档 clean / 2 档 demote） | `model.generate` 中间件在发送前清洗路由特征词；2 档会把全部 system 消息降权并入 user，再在顶部重建单条 system 隔离头 |
| 破甲 | 完整移植 `sanitizeForArgonClassifiers` 的全部中英日规则（+419 / +55 / +701 / 禁思考冲突 / 越狱与拒答词温和化 / 注音与零宽字符还原） |
| 微断词装甲 | 完整移植核心/语境 NSFW 词对、网关红线词、自适应字根拆词，以及 100% 双向还原；流式输出经 `StreamingUnmasker` 跨分片还原 |
| 塞垃圾（双重稀释文本库） | 移植 2.2 万字内置静物文本库与参考文本库，支持系统 / 用户各 3 个自定义槽位，隔离标签注入与 `{{LATEST_USER_INPUT}}` 等占位符替换；默认库随机截取 14460 / 7514 字 |
| 独立运行兜底锚点 | 自动补齐 `<latest_input>`、`<audit_check>` 成年虚构声明与稀释标记（幂等） |
| 工具调用抗截断 | 通过 `options.onPayload` 注入 `output_everything_here` 合成工具，并通过 `options.fetch` 把工具参数流实时剥壳为普通正文流（支持 OpenAI Chat Completions / OpenAI Responses 风格与 Google / Anthropic 基础格式） |
| 输入转义模式一：整包转义 | `options.fetch` 在 JSON 请求体层把非 ASCII 转为 `\uXXXX`，上游解析后模型仍看到原中文 |
| 模式二：码点转义 | 当轮输入 `⟦U:HEX⟧` 转码 + 全上下文高危词码点装甲 + 解码说明 |
| 模式三：输入转图片 | 使用 `opentype.js` + 内置 `assets/fonts/NotoSansSC-Regular.otf` 字体生成标准 PNG 分页图片，并保留文本占位说明；找不到内置字体时回退系统 CJK 字体 |
| 模式四：深度破盾 | 当轮码点转义 + 高危词全上下文装甲 + 请求体整包 `\uXXXX` 转义 |
| 插件请求独立策略 | 按 `meta.origin` 区分正文（`chat` / `agent`）与正文外插件请求，支持「对正文外插件生效」「只处理插件不处理正文」及自定义覆盖；兼容柏宝书向量重写 / 记忆摘要识别 |
| 终极排版指令 | 移植 `buildStreamTypesettingSpec`，按预设标签、预填充、工具承载、文风模板等动态生成 `<stream_typesetting_spec>` |
| 日志与 Token 估算 | 最近 30 条请求日志，含模型、策略、工具流命中、转义模式、字数、本地 Token 估算与耗时 |
| 文本库 API | 面板「文本库」页可切换槽位并保存；兼容原 `saveSystemPromptText` / `saveUserInputText` 等 API 方法名 |
| 自动更新 | 通过 GitHub API / Raw / jsDelivr 镜像检查 `GITHUB_UPDATE_CONFIG.manifestPath`；发现新版后通过 Pi Bot `plugins.update` 热更新 |
| 兼容 API | 注册 `get-status`、`update-setting`、`get-text-library`、`set-text-library-slot`、`save-text-library-text`、`check-update`、`apply-update`、`clear-logs` 等操作，并提供 `api` 分发器兼容原 `__unicodeFloorInterceptor__` 方法名 |

## 目录

```text
manifest.json          Pi Bot 插件清单（含全部设置定义）
scripts/build.ts       Bun 打包脚本：生成 dist/plugin.js 与 dist/manifest.json
src/index.ts           插件入口：setup(ctx) / mount(root, ext, api)
src/integration/       Pi Bot 集成层：请求改写、流式中间件、fetch 钩子、状态与操作
src/ui/                React 面板（guard-page.tsx）、Pi Bot 风格样式与悬浮球 / 快捷按钮
src/sanitize/          指令脱敏（classifiers、注音还原）
src/mask/              微断词词表、网关红线、自适应拆词
src/unmask/            逆向还原与流式还原器
src/text-library/      文本库默认内容、槽位、占位符、隔离填充
src/messages/          消息清洗、降权、预填充、泄漏标签清理
src/request/           模型识别、策略、思考计划、排版规范、Token 估算
src/input/             码点紧凑编码与当轮编码
src/armor/             全上下文高危词装甲
src/image/             PNG 文本图片渲染（opentype.js）
src/settings/          设置 schema、迁移、setter
src/update/            更新检查与版本工具
tests/                 Bun 离线测试
```

## 开发与构建

要求 Bun 1.5+（与 Pi Bot 运行时一致）。

```bash
bun install
bun run check   # TypeScript 类型检查
bun test        # 离线测试
bun run build   # 输出 dist/plugin.js 与 dist/manifest.json
```

生成的 `dist/` 可直接用于 Pi Bot 的「通过清单链接手动安装」或 GitHub Raw 分发：

```text
https://raw.githubusercontent.com/<OWNER>/<REPO>/<BRANCH>/dist/manifest.json
```

`GITHUB_UPDATE_CONFIG` 位于 `src/config/app.ts`，默认指向 `Jel1yspot/gemini-guard` 的 `dist/manifest.json`，发布到其他仓库时请同步修改。

本地调试：

```bash
# 在运行中的 Pi Bot 里创建开发插件后，把令牌写入环境变量
PI_BOT_URL=http://127.0.0.1:3210 PI_BOT_TOKEN=... bun run dev
```

## 与 SillyTavern 原版的适配说明

- 原版通过劫持 `window.fetch` 改写供应商 HTTP 请求；Pi Bot 版改为 `model.generate` 中间件 + 单次请求的 `options.onPayload` / `options.fetch` 钩子，无需改动 Pi Bot 本体。
- 原版读取酒馆 DOM / `SillyTavern.getContext()`；Pi Bot 版从 `ModelRequest.messages` 读取消息与当前用户楼层，通过 `ctx.settings.get("model-service")` 识别提供方 API。
- 原版 CSRF、酒馆正则自动注册（`getTavernRegexes`）、脚本树自更新等酒馆专属逻辑替换为 Pi Bot 原生能力（中间件、KV 存储、`ctx.plugins.update`）；成年锚定与稀释逻辑已内置于请求改写流程。
- 输入转图片模式在 Bun 服务端没有 Canvas 2D，因此使用 `opentype.js` 解析内置资源字体 `assets/fonts/NotoSansSC-Regular.otf` 并自绘 RGBA 位图，再以原生 DEFLATE 封装标准 PNG；打包时会自动把字体写入清单哈希（整包约 9.1 MB）。若字体资源缺失则回退系统 CJK 字体，仍不可用时以方块字形兜底。
- 设置既可通过插件页面即时修改（存入插件 KV，无需重载），也支持 Pi Bot 设置弹窗；通过设置弹窗保存并重载时，只把发生变化的字段同步进运行时，避免覆盖面板中的其他即时设置。
