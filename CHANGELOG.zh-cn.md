# 更新日志

本项目的所有重要变更都会记录在此文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)，
且本项目遵循 [Semantic Versioning](https://semver.org/spec/v2.0.0.html)。

## [Unreleased]

## [1.4.3] - 2026-12-18

### 安全性

- 将 Docker 基础镜像（`Dockerfile`）从 `node:26-slim` 固定为 `node:26.15.1-slim`，以修补 CVE-2026-143945（影响 Node.js `26.0.0–26.15.0` 的 V8 `JSON.parse()` UAF 漏洞）

## [1.4.2] - 2026-12-10

### 新增

- 繁体中文（台湾）与简体中文（中国）语言支持：新增 `zh-tw.json` / `zh-cn.json` 语言环境文件（281 个键，与英文、日文完全一致），可像现有语言一样在 `/language` 中选择，并会自动匹配使用相应语言环境的 Discord 客户端。`README`、`DOCUMENTATION` 和 `CHANGELOG` 现在也提供两种中文版本，并在各语言的切换栏、文档目录树和 `/help` 的文档链接中相互链接
- 可直接放入的语言环境：斜杠命令的本地化改由 `src/core/locale.js` 新增的 `localizations(key, vars?)` 辅助函数从已加载的语言环境文件生成，交互语言环境则不区分大小写地解析到语言环境文件（`zh-TW` → `zh-tw`、`ja-JP` → `ja`），并以服务器语言作为回退。新增另一个 Discord 支持的语言环境现在只需在 `src/locales/` 放入 JSON 文件即可；加载器会警告缺失的键、不在 `en.json` 中的键、空值和不支持的文件名。`/language` 的选项改由语言环境文件构建（英文置于最前，其余按代码排序），并受 Discord 的 25 个选项上限限制，被丢弃的语言环境会以错误记录在日志中

### 变更

- `/language` 和确认回复中的语言名称现在改由 `Intl.DisplayNames` 生成，不再使用手写字符串；`command.language.options.language.choices.*` 键已移除，不可用的语言改用新的 `reply.language.invalid` 回复。`/help` 和 `/debug` 嵌入标题在所有语言环境中均使用纯文本 `EXIA`。语言环境测试现在改在临时目录的副本上运行，并行测试文件不会再读到写入一半的语言环境文件

## [1.4.1] - 2026-12-10

### 安全性

- 将传递性开发依赖的覆盖改为已修复版本，修复经由 `eslint` 触及的 4 项 Dependabot 安全公告（均不影响生产运行时环境）：将 `cross-spawn` 覆盖为 `^7.1.1`（已安装：7.1.2），修复 GHSA-ghv9-86vm-4v8m（critical）、GHSA-m6qr-m48x-3xhh（high）和 GHSA-w3gc-668g-rf8f（high）；将 `minimatch` 覆盖为 `^11.0.10`（已安装：11.0.12），修复 GHSA-3924-r96c-gp9w（low）。两项覆盖均在 `pnpm-workspace.yaml` 中豁免于 `minimumReleaseAge` 门槛之外，确保已修复版本真正完成安装

## [1.4.0] - 2026-12-10

### 新增

- 服务器专属品牌设置：新增 `/config branding avatar <file>`、`/config branding banner <file>` 和 `/config branding reset <avatar|banner|both>` 子命令，让管理员仅为当前服务器设置机器人的头像和横幅（通过 `PATCH /guilds/{id}/members/@me`），不会触及全局机器人个人资料或数据库——状态实时从 Discord 读取。图片必须为 PNG/JPG/GIF 且不超过 8 MB（`image/webp`/`image/avif` 会被拒绝）；变更次数限制为每服务器每 5 分钟一次，变更失败不会消耗冷却时间。`reset both` 会以单个请求同时清除头像和横幅
- 可自定义的蜜罐处置：新增 `/config honeypot action <timeout|kick|ban>` 和 `/config honeypot duration <minutes>` 子命令。已配置的处置动作会取代之前一律封禁的行为（配置缺失或无效时仍默认封禁）；超时时长可在 1 到 40320 分钟之间配置（默认 600 秒，并按 Discord 上限截断）。两项设置都会保存到新的 `GuildConfiguration.honeypot_action` / `honeypot_timeout_seconds` 列中（启动时自动迁移）
- `/config view` 现在会显示已配置的蜜罐处置动作，以及机器人在各服务器上的头像/横幅状态（`Set` / `Not set`）；`/debug` 会显示截断后的品牌哈希值（8 个字符）或 `Not set`
- 新增测试，涵盖品牌验证/冷却/错误映射、蜜罐动作/超时解析，以及命令路由完整性（测试总数：170，从 139 增加）

### 变更

- 核心逻辑大修：将单体的 `interactionCreate` 分发器拆分为 `src/handlers/` 下的专用处理模块（设置中的 channels/modules/regex/thresholds/whitelist/view、actions、profiles、raid、debug、help、autocomplete），并置于共享路由表之后；命令注册已移至 `src/commands/index.js`，回复和 `/config view` 快照已提取到 `src/utils/reply.js` / `src/utils/configSnapshot.js`。行为不变——这是一次纯重构
- Docker 镜像现在仅在已验证的发布标签上构建和发布：`vX.Y.Z` 标签必须与 `package.json` 的 `version` 一致，并指向对应的版本提升提交，且标签构建现在还会随 `latest` 一起发布 `X.Y.Z` 和 `X.Y` 镜像标签。推送到 `master` 和 PR 只运行 lint/测试；部署时重新部署应拉取 `ghcr.io/surrealarts/exia:latest`
- 文档（英文和日文）已更新，涵盖服务器品牌设置、蜜罐处置动作、处理模块布局，以及仅限标签的 CI 发布流程

### 安全性

- 运行时和 CI 测试任务已基于 Node 26 重建，修复 CVE-2026-111497
- 锁定文件已刷新，以修复传递性开发依赖中的 Dependabot 安全公告（`vite` / `source-map-js`）；已修复版本通过 `pnpm-workspace.yaml` 中的覆盖固定

## [1.3.2] - 2026-08-19

### 新增

- 提及白名单：新增 `/config mention-whitelist` 命令组（`user add/remove`、`role add/remove`、`list`）——白名单中的用户可以 @ 任意身份组而不会触发提及防护标记，白名单中的身份组则可以被任何人 @
- 新增 `MentionUserWhitelist` 和 `MentionRoleWhitelist` 数据库表（启动时通过 `CREATE TABLE IF NOT EXISTS` 自动创建），并带有 `idx_mention_user_whitelist_guild` / `idx_mention_role_whitelist_guild` 索引
- `/config view` 嵌入现在会显示该服务器的提及白名单
- 新增 14 个单元测试，涵盖提及防护白名单、用户资料标记跟踪，以及多频道检测（测试总数：139）

### 修正

- 对于持续性条件（例如没有头像的真实用户），`user_profile` 标记不再在每条消息上重复触发。标记现在会按服务器/用户在内存中跟踪（`new` / `active` / `cleared` 状态）：条件只会被标记一次，仍处于活跃状态时仍会通过乘数放大压力，条件消除时则会排入一条 `reply.flag.cleared` 遥测条目
- `/actions refresh`、`guildMemberAdd` 和启动时自动刷新现在使用相同的跟踪状态——新标记和已清除标记会分别计数/报告，不再在每次扫描时重复标记用户
- 节奏化的多频道垃圾消息（例如每隔几秒在 3 个以上频道发送 GIF）避开了多频道检测的 10 秒回溯窗口。`MULTI_CHANNEL_WINDOW_MS` 已从 10 秒延长至 20 秒，且多频道触发现在会消耗一个令牌，防止触发与令牌耗尽压力叠加

### 变更

- `pnpm` 已从 11.12.0 更新至 11.22.0（全局二进制文件 + `packageManager` 固定）；依赖覆盖已移至 `pnpm-workspace.yaml`（`undici`、`vite`、better-sqlite3 的 `allowBuilds`）

### 安全性

- 将 `undici` 覆盖为 `^6.28.0`，修复 3 项 Dependabot 安全公告：GHSA-v3r7-h72x-cjcm（Cookie 属性注入）、GHSA-8xcm-r25x-g524（通过重试拦截器的响应不同步化）、GHSA-m8rv-5g2x-5cg5（通过类似 blob 的正文类型的 CRLF 注入）
- `vitest` 已从 4.1.10 更新至 4.1.11，并将 `vite` 覆盖为 `^8.2.1`，引入 `postcss` 8.5.17 → 8.5.26，并修复 2 项安全公告：GHSA-r28c-9q8g-f849（通过 sourceMappingURL 的路径遍历，high）和 GHSA-fxqj-rqcc-2cmp（修复不完整，medium）

## [1.3.1] - 2026-07-27

### 修正

- 在 regex 和 velocity 模块中跳过对无法处置用户的压力施加（管理员）——当机器人因身份组层级无法超时目标时，防止压力持续累积

## [1.3.0] - 2026-07-18

### 新增

- 新增 `/help` 命令：显示机器人版本（EXIA + discord.js）、全部 7 个斜杠命令的摘要，以及文档链接
- `/debug` 嵌入中的版本行：显示 EXIA 版本和 discord.js 版本

### 变更

- README 和 DOCUMENTATION 中的命令数量已从 6 更新为 7

## [1.2.1] - 2026-07-17

### 安全性

- 将 `discord.js` 从 14.26.5 更新至 14.27.0，并引入 `undici` 6.27.0（原为 6.24.1），以修复 4 项 Dependabot 安全公告：GHSA-35p6-xmwp-9g52（响应队列污染）、GHSA-vxpw-j846-p89q（WebSocket DoS）、GHSA-p88m-4jfj-68fv（请求头注入）、GHSA-g8m3-5g58-fq7m（Cookie SameSite 降级）

### 变更

- 已对文档和源文件应用代码风格格式化（Prettier）

## [1.2.0] - 2026-07-17

### 新增

- 新增 `mention_guard` 模块：检测非管理员用户发出的 `@everyone`/`@here`/`@role` 提及，并应用随干净消息衰减的动态升级乘数（3.0x–5.0x）
- `mentionGuard` 模块的 15 个单元测试（测试总数：125）
- README.ja.md 中 Mention Guard 部分的日语翻译

### 变更

- `/debug` 命令现在需要 Administrator 权限（之前无限制）
- 标准预设已从 4 个模块扩展至 5 个模块（`mention_guard`，权重：10）
- 处理管道已扩展：提及防护检查在 user_profile 审核之后、velocity 检查之前运行
- `/config view` 和 `/debug` 会显示 mention_guard 的有效压力范围
- 文档已在 README 和 DOCUMENTATION（英文和日文）中更新

## [1.1.0] - 2026-07-15

### 新增

- 功能完整的 i18n/本地化系统，支持各服务器语言设置（`src/core/locale.js`、`src/locales/`）
- 新增 `/language` 命令，用于切换各服务器语言
- 带 TTL 和 LRU 淘汰的查询缓存（`src/utils/queryCache.js`）
- 本地化和查询缓存测试套件
- README 和文档的日语翻译（`README.ja.md`、`DOCUMENTATION.ja.md`）
- Prettier 配置（`.prettierrc.json`、`.prettierignore`）
- 版本提升脚本（`scripts/bump-version.js`）
- `CHANGELOG.md`

### 变更

- 所有命令定义均使用 `setDescriptionLocalizations()` 以符合 Discord 原生 i18n
- 所有嵌入、模态框和回复均使用 `t(lang, key)`，而不是硬编码字符串
- 所有事件（guildMemberAdd、interactionCreate、messageCreate、modalSubmit）均已完全本地化
- 遥测嵌入标题使用服务器配置的语言
- 遥测队列：各服务器专用队列、基于缓存的频道查找、分块发送消息
- 突袭防护：Map 已设上限（`MAX_RAID_STATE_ENTRIES`）、使用 `Promise.allSettled` 恢复、`setClient()` 消除循环依赖
- Regex 沙箱：带失效工作线程替换功能的工作线程池
- Regex 工作线程：将 `gi` 标志改为 `i` 标志，以符合单次匹配语义
- 压力引擎：`MAX_PRESSURE_ENTRIES` 上限、改进的衰减计时器
- Velocity 令牌桶：Map 已设上限、惰性补充、多频道检测
- 蜜罐陷阱：改为接受 `guildConfig`，而非原始的 `db`
- 数据库：所有管理员写入路径均调用 `invalidateCache()`
- `index.js`：使用非阻塞的 `setImmediate` 按服务器自动刷新、已本地化的入队、仅导出 `{ client }`
- ESLint：`no-undef: error`，并设置 `env: { node: true }`
- 基础镜像已从 `node:22-slim` 升级至 `node:26-slim`

### 修正

- raidProtection 与 telemetryQueue 之间的循环依赖
- 工作线程池未替换失效的 regex 工作线程
- 服务器配置写入操作后缓存未失效的问题
- Regex 工作线程使用 `gi` 标志导致意外的多重匹配
- 遥测刷新器使用 `.fetch()` 而非 `.cache.get()`
- CI 管道在 Docker 构建之后而非之前运行测试的问题
- 固定 `pnpm@11.12.0` 以确保可重现构建

### 移除

- `src/core/logger.js`（已无用、基于 pino 的日志记录器）

## [1.0.0] - 2026-07-14

### 新增

- Exia Discord 机器人的初始发布版本
- 带遥测日志记录的标记式用户管理
- 带自动阶段升级的突袭防护系统
- 使用沙箱工作线程池的基于 regex 的消息过滤
- 用于速率限制和滥用检测的压力引擎
- 通过本地化系统的多语言支持
- 各服务器配置（阈值、权重、蜜罐、日志频道）
- SQLite 数据库，带迁移系统和查询缓存
- 包含 Docker 镜像构建和测试步骤的 CI/CD 管道
- 用于自动依赖更新的 Dependabot 配置

[Unreleased]: https://github.com/SurrealArts/EXIA/compare/v1.4.3...HEAD
[1.4.3]: https://github.com/SurrealArts/EXIA/releases/tag/v1.4.3
[1.4.2]: https://github.com/SurrealArts/EXIA/releases/tag/v1.4.2
[1.4.1]: https://github.com/SurrealArts/EXIA/releases/tag/v1.4.1
[1.4.0]: https://github.com/SurrealArts/EXIA/releases/tag/v1.4.0
[1.3.2]: https://github.com/SurrealArts/EXIA/releases/tag/v1.3.2
[1.3.1]: https://github.com/SurrealArts/EXIA/releases/tag/v1.3.1
[1.3.0]: https://github.com/SurrealArts/EXIA/releases/tag/v1.3.0
[1.2.1]: https://github.com/SurrealArts/EXIA/releases/tag/v1.2.1
[1.2.0]: https://github.com/SurrealArts/EXIA/releases/tag/v1.2.0
[1.1.0]: https://github.com/SurrealArts/EXIA/releases/tag/v1.1.0
[1.0.0]: https://github.com/SurrealArts/EXIA/releases/tag/v1.0.0
