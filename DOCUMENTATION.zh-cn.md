# EXIA — 完整项目文档

**版本：** 1.4.1  
**技术栈：** Node.js 26 + Discord.js v14 + better-sqlite3 (SQLite, WAL 模式)  
**包管理器：** pnpm 11.22（仅 ESM）  
**入口点：** `src/index.js`

---

## 目录

1. [项目结构](#1-项目结构)
2. [环境与构建工具链](#2-环境与构建工具链)
3. [核心引擎](#3-核心引擎)
   - 3.1 数据库 (`src/core/database.js`)
   - 3.2 压力引擎 (`src/core/pressureEngine.js`)
   - 3.3 语言环境 (`src/core/locale.js`)
   - 3.4 配置 (`src/config/config.js`)
4. [事件](#4-事件)
   - 4.1 消息创建 (`src/events/messageCreate.js`)
   - 4.2 交互创建 (`src/events/interactionCreate.js`)
   - 4.3 服务器成员加入 (`src/events/guildMemberAdd.js`)
   - 4.4 模态框提交 (`src/events/modalSubmit.js`)
5. [模块](#5-模块)
   - 5.1 速率令牌桶 (`src/modules/velocityBucket.js`)
   - 5.2 正则表达式沙盒 (`src/modules/regexSandbox.js` + `regexWorker.js`)
   - 5.3 蜜罐陷阱 (`src/modules/honeypotTrap.js`)
   - 5.4 用户资料 (`src/modules/userProfile.js`)
   - 5.5 突袭防护 (`src/modules/raidProtection.js`)
   - 5.6 提及防护 (`src/modules/mentionGuard.js`)
6. [命令](#6-命令)
   - 6.1 配置 (`src/commands/configuration.js`)
   - 6.2 申诉 (`src/commands/appeals.js`)
   - 6.3 配置文件 (`src/commands/profiles.js`)
   - 6.4 突袭 (`src/commands/raid.js`)
   - 6.5 调试 (`src/commands/debug.js`)
   - 6.6 帮助 (`src/commands/help.js`)
   - 6.7 语言 (`src/commands/language.js`)
7. [工具](#7-工具)
   - 7.1 CLOG (`src/utils/clog.js`)
   - 7.2 遥测队列 (`src/utils/telemetryQueue.js`)
   - 7.3 查询缓存 (`src/utils/queryCache.js`)
   - 7.4 回复辅助函数 (`src/utils/reply.js`)
   - 7.5 配置快照 (`src/utils/configSnapshot.js`)
8. [通信流程](#8-通信流程)
9. [运行应用程序](#9-运行应用程序)

---

## 1. 项目结构

```
EXIA/
├── .github/
│   ├── workflows/
│   │   └── docker-image.yml          # GitHub Actions：Docker 构建 + 推送到 ghcr.io
│   └── dependabot.yml                # 每周 npm 与 Docker 依赖包更新
├── data/                             # SQLite 数据库目录 (gitignored)
├── scripts/
│   └── bump-version.js               # 版本升级脚本
├── src/
│   ├── index.js                      # 入口点：客户端初始化、命令注册、自动刷新
│   ├── commands/
│   │   ├── appeals.js                # /actions 命令构建器 (appeal、rejoin、ban、refresh)
│   │   ├── routes.test.js            # Vitest 守护：每个命令/子命令都有处理函数
│   │   ├── configuration.js          # /config 命令构建器 (modules、thresholds、regex 等)
│   │   ├── debug.js                  # /debug 命令构建器
│   │   ├── help.js                   # /help 命令构建器
│   │   ├── index.js                  # 斜杠命令注册表 (单一可信来源)
│   │   ├── language.js               # /language 命令构建器 + 处理函数
│   │   ├── language.test.js          # /language 选项的 Vitest 测试套件
│   │   ├── profiles.js               # /profiles 命令构建器 (list、create、apply 等)
│   │   └── raid.js                   # /raid 命令构建器 (stage、status)
│   ├── config/
│   │   └── config.js                 # dotenv-flow 加载器、环境变量验证、导出项
│   ├── core/
│   │   ├── database.js               # SQLite 初始化、9 个数据表、迁移、Standard 配置文件
│   │   ├── locale.js                 # i18n: t(), localizations(), getAvailableLanguages(),
│   │   │                             #   getGuildLanguage(), resolveInteractionLang()
│   │   ├── locale.test.js            # 语言环境的 Vitest 测试套件
│   │   ├── pressureEngine.js         # 内存中的压力分数、衰减、mutex、fast-track
│   │   └── pressureEngine.test.js    # 压力引擎的 Vitest 测试套件
│   ├── events/
│   │   ├── guildMemberAdd.js         # 加入服务器时的用户资料审计 + 遥测入队
│   │   ├── interactionCreate.js      # 轻量路由器：命令分发映射表 + 自动补全
│   │   ├── messageCreate.js          # 完整的消息管道：模块、倍率、处罚
│   │   └── modalSubmit.js            # 正则表达式创建/编辑模态框处理
│   ├── handlers/
│   │   ├── actions.js                # /actions 处理函数 (appeal、rejoin、ban、refresh)
│   │   ├── autocomplete.js           # 配置文件与正则表达式标识符的自动补全
│   │   ├── config/
│   │   │   ├── branding.js           # branding avatar / banner / reset
│   │   │   ├── channels.js           # honeypot set / logchannel set
│   │   │   ├── index.js              # /config 分发器 (group:subcommand → 处理函数)
│   │   │   ├── modules.js            # modules toggle / weight / critical
│   │   │   ├── regex.js              # regex create / list / edit / delete
│   │   │   ├── thresholds.js         # thresholds assign
│   │   │   ├── view.js               # /config view 嵌入消息构建器
│   │   │   └── whitelist.js          # mention-whitelist user / role / list
│   │   ├── debug.js                  # /debug 处理函数
│   │   ├── help.js                   # /help 处理函数
│   │   ├── profiles.js               # /profiles 处理函数 (list、current、create、apply、export,
│   │   │                             #   import、remove)
│   │   └── raid.js                   # /raid 处理函数 (stage、status)
│   ├── locales/
│   │   ├── en.json                   # 英文语言环境字符串
│   │   ├── ja.json                   # 日文语言环境字符串
│   │   ├── zh-tw.json                # 繁体中文（台湾）语言环境字符串
│   │   └── zh-cn.json                # 简体中文（中国）语言环境字符串
│   ├── modules/
│   │   ├── honeypotTrap.js           # 对受限频道消息应用 fast-track 处罚 (timeout/kick/ban)
│   │   ├── honeypotTrap.test.js      # 蜜罐陷阱的 Vitest 测试套件
│   │   ├── mentionGuard.js           # @everyone/@here/@role 检测 + 动态倍率
│   │   ├── mentionGuard.test.js      # 提及防护的 Vitest 测试套件
│   │   ├── raidProtection.js         # 三阶段突袭升级、权限备份/还原
│   │   ├── raidProtection.test.js    # 突袭防护的 Vitest 测试套件
│   │   ├── regexSandbox.js           # 具有超时机制的 Worker 线程正则表达式评估
│   │   ├── regexSandbox.test.js      # 正则表达式沙盒的 Vitest 测试套件
│   │   ├── regexWorker.js            # Worker 线程：接收 {pattern, content}，返回 {matched}
│   │   ├── regexWorker.test.js       # 正则表达式 Worker 的 Vitest 测试套件
│   │   ├── userProfile.js            # 账号年龄/头像审计 → {multiplier, reasons}
│   │   ├── userProfile.test.js       # 用户资料的 Vitest 测试套件
│   │   ├── velocityBucket.js         # 令牌桶速率限制 + 多频道检测
│   │   └── velocityBucket.test.js    # 速率令牌桶的 Vitest 测试套件
│   └── utils/
│       ├── clog.js                   # 带时间戳的彩色控制台日志工具
│       ├── configSnapshot.js         # 配置文件表的 snapshotConfig / restoreConfig
│       ├── queryCache.js             # 具有 TTL 的查询缓存与 LRU 淘汰机制
│       ├── queryCache.test.js        # 查询缓存的 Vitest 测试套件
│       ├── reply.js                  # replyEphemeral / replyUnknownSubcommand 辅助函数
│       ├── telemetryQueue.js         # 批量嵌入消息日志队列 + 刷新器
│       └── telemetryQueue.test.js    # 遥测队列的 Vitest 测试套件
├── .dockerignore                     # Docker 构建排除模式
├── .env.example                      # 必需的环境变量模板
├── .gitignore                        # Git 排除模式
├── .prettierignore                   # Prettier 排除模式
├── .prettierrc.json                  # Prettier 设置
├── CHANGELOG.ja.md                   # 日文更新日志
├── CHANGELOG.md                      # 版本更新日志
├── CHANGELOG.zh-tw.md                # 繁体中文（台湾）更新日志
├── CHANGELOG.zh-cn.md                # 简体中文（中国）更新日志
├── docker-compose.yml                # 单一服务 compose (含命名卷)
├── Dockerfile                        # 多阶段 Docker 构建 (build → final slim)
├── DOCUMENTATION.ja.md               # 日文文件
├── DOCUMENTATION.md                  # 本文件
├── DOCUMENTATION.zh-tw.md            # 繁体中文（台湾）文件
├── DOCUMENTATION.zh-cn.md            # 简体中文（中国）文件
├── entrypoint.sh                     # 容器入口点：创建 /app/data，执行 CMD
├── eslint.config.js                  # ESLint flat 设置
├── LICENSE                           # MIT 许可证
├── package.json                      # 项目清单、脚本、依赖包
├── pnpm-lock.yaml                    # 依赖锁文件
├── pnpm-workspace.yaml               # Pnpm 设置：覆盖项目、允许的构建脚本
├── README.ja.md                      # 日文用户指南
├── README.md                         # 面向用户的介绍与部署指南
├── README.zh-tw.md                   # 繁体中文（台湾）用户指南
└── README.zh-cn.md                   # 简体中文（中国）用户指南
```

---

## 2. 环境与构建工具链

### 运行时

- **Node.js:** 26 (LTS)
- **包管理器：** pnpm 11.22（通过 `corepack`）
- **模块系统:** ESM (package.json 中的 `"type": "module"`)

### 依赖包

| 包               | 版本     | 用途                          |
| ---------------- | -------- | ----------------------------- |
| `discord.js`     | ^14.27.0 | Discord API 客户端 + 交互框架 |
| `better-sqlite3` | ^12.11.1 | 同步 SQLite3 绑定 (WAL 模式)  |
| `dotenv-flow`    | ^4.1.0   | `.env` 加载，支持按环境覆盖   |

### 开发依赖包

| 包                | 用途                  |
| ----------------- | --------------------- |
| `eslint` ^10.7.0  | 代码检查（flat 配置） |
| `prettier` ^3.9.5 | 代码格式化            |
| `vitest` ^4.1.11  | 测试运行器            |
| `globals` ^17.7.0 | ESLint 全局变量       |

### 脚本

| 命令                  | 说明                                                            |
| --------------------- | --------------------------------------------------------------- |
| `pnpm start`          | `node src/index.js` — 生产环境启动                              |
| `pnpm dev`            | `node --watch src/index.js` — 热重载开发                        |
| `pnpm debug`          | `node --watch src/index.js --debug` — 带 --debug 标志的开发模式 |
| `pnpm lint`           | `prettier --check . && eslint .` — 格式检查 + 代码检查          |
| `pnpm prettier-write` | `prettier --write .` — 自动格式化                               |
| `pnpm test`           | `vitest` — 运行测试套件                                         |
| `pnpm test:watch`     | `vitest --watch` — 监视模式                                     |

### CI/CD (GitHub Actions)

工作流：`.github/workflows/docker-image.yml`

- **触发条件：** 推送到 `master`、推送 release 标签 (`vX.Y.Z`)，或向 `master` 提交 PR
- **测试** (每次触发都执行)：安装、运行代码检查，并运行测试套件
- **构建 + 推送** (仅限 release 标签，且在测试通过后)：验证标签与 `package.json` 的 `version` 一致，且指向版本升级提交 (`vX.Y.Z`)，接着检出代码、设置 Docker Buildx、登录 GHCR、通过 `docker/metadata-action` 提取元数据，并构建和推送 `ghcr.io/surrealarts/exia:latest`，以及版本 (`X.Y.Z`) 与 `X.Y` 标签
- 缓存：供层使用的 GitHub Actions 缓存 (type=gha)

### Dependabot

`.github/dependabot.yml` 每周一 09:00 UTC 定时更新以下项目：

- **npm** 生态系统 (根目录) — 生产和开发依赖包分别分组，仅 minor/patch 更新
- **docker** 生态系统 (根目录)

### 依赖覆盖设置 (`pnpm-workspace.yaml`)

pnpm 11 从 `pnpm-workspace.yaml` 读取设置 (package.json 的 `pnpm` 字段不再被读取)：

- `overrides.undici: ^6.28.0` — 强制为 `@discordjs/rest` 使用已修补的 undici 版本 (Dependabot 安全公告)
- `overrides.vite: ^8.2.1` — 强制使用会拉入 `postcss >= 8.5.23` 的 vite 版本 (Dependabot 安全公告)
- `allowBuilds.better-sqlite3: true` — 允许 better-sqlite3 的原生构建脚本 (这是必需的设置，否则 `pnpm run` 会以 `ERR_PNPM_IGNORED_BUILDS` 错误退出)
- `minimumReleaseAgeExclude` (`vitest`、`@vitest/*`) — 从 pnpm 11.22 内置的 24 小时 `minimumReleaseAge` 供应链关卡中豁免仅供开发使用的测试工具链，否则 vitest 发布后不久就会导致锁文件验证失败

---

## 3. 核心引擎

### 3.1 数据库 (`src/core/database.js`)

在启用外键的情况下，以 **WAL 模式**初始化 **better-sqlite3** 连接。数据库文件为 `data/exia.db`。

#### 初始化流程

1. 在启动时由 `src/index.js` 调用 `initDatabase()`
2. 确保 `data/` 目录存在 (递归 `mkdirSync`)
3. 在 `data/exia.db` 打开数据库
4. 设置 `PRAGMA journal_mode = WAL` 与 `PRAGMA foreign_keys = ON`
5. 调用 `createTables()` — 若不存在则创建 9 个数据表
6. 调用 `runMigrations()` — 应用增量式结构迁移

#### 数据表

| 数据表                   | 主键                                                                                                                                              | 说明                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GuildConfiguration**   | `guild_id TEXT`                                                                                                                                   | 每个服务器专属的设置：log_channel_id、appeal_link、rejoin_link、honeypot_channel_id、honeypot_action (TEXT，默认为 'ban')、honeypot_timeout_seconds (INTEGER，默认为 600)、active_profile、时间戳 |
| **ModuleWeights**        | `(guild_id, module_name)`                                                                                                                         | 模块开关：weight (INT)、is_critical (BOOL)、is_enabled (BOOL)                                                                                                                                     |
| **ThresholdActions**     | `(guild_id, pressure_tier)`                                                                                                                       | 压力→动作映射：action (TEXT)、message_delete_seconds (INT)、pressure (INT)                                                                                                                        |
| **RegexRules**           | `(guild_id, rule_identifier)`                                                                                                                     | 自定义正则表达式模式：pattern (TEXT)、threat_weight (INT)、is_critical (BOOL)                                                                                                                     |
| **ConfigProfiles**       | `(guild_id, profile_name)`                                                                                                                        | 命名配置快照：profile_data (JSON TEXT)、is_locked (BOOL)                                                                                                                                          |
| **RaidState**            | `guild_id TEXT`                                                                                                                                   | 当前活跃的突袭阶段、权限备份 JSON 数据块、started_at                                                                                                                                              |
| **MentionUserWhitelist** | `(guild_id, user_id)`                                                                                                                             | 豁免于提及防护角色 ping 标记的用户 (可 ping 任何角色)                                                                                                                                             |
| **MentionRoleWhitelist** | `(guild_id, role_id)`                                                                                                                             | 任何人都可提及且不会触发提及防护标记的角色                                                                                                                                                        |
| **Indexes**              | `idx_module_weights_guild`, `idx_threshold_tier`, `idx_regex_rules_guild`, `idx_mention_user_whitelist_guild`, `idx_mention_role_whitelist_guild` | 性能索引                                                                                                                                                                                          |

新增的数据表会在启动时通过 `CREATE TABLE IF NOT EXISTS` 自动创建，因此现有数据库无需手动迁移即可获取这些数据表 (新增字段则通过 `runMigrations()` 处理)。

#### 数据库迁移 (`runMigrations()`)

在每次启动时运行。在变更前会检查 `PRAGMA table_info` 以确认字段是否存在：

- **v1:** 为 `GuildConfiguration` 新增 `active_profile` 字段 (默认为 `'Standard'`)
- **v2:** 为 `ThresholdActions` 新增 `pressure` 字段 (默认为 `25`)
- **v3:** 迁移现有的 `ConfigProfiles`，条件为 `profile_name = 'Standard'`：
  - 规范化 `modules[].name` → `module_name`、`modules[].critical` → `is_critical`、`modules[].enabled` → `is_enabled`
  - 规范化 `thresholds[].tier` → `pressure_tier`、`thresholds[].deleteSec` → `message_delete_seconds`
  - 若不存在，则添加 "Anti-invites" 正则表达式规则
  - 移除旧版的 `guildConfig` 键

#### Standard 配置文件

`ensureStandardProfile(guildId)` — 若服务器尚无配置文件，则为该服务器创建一个锁定的 Standard 配置文件：

- **5 个模块：** user_profile (15)、velocity (10)、honeypot (0, critical)、regex (10)、mention_guard (10)
- **4 个阈值：** T1 warn 25p、T2 mute 50p、T3 kick 75p、T4 ban 100p
- **1 条正则表达式规则：** Anti-invites — 匹配 Discord 邀请 URL，权重为 50
- 配置文件已锁定 (`is_locked = 1`) — 无法移除

`applyStandardProfile(guildId)`——将 Standard 配置文件数据写入当前使用的配置表（GuildConfiguration、ModuleWeights、ThresholdActions、RegexRules）。当服务器尚无配置时，会在该服务器的第一条消息时被调用。在事务中执行。

#### 辅助函数

`getDatabase()` — 返回单例的 db 实例。若尚未先调用 `initDatabase()`，会抛出错误。

### 3.2 压力引擎 (`src/core/pressureEngine.js`)

内存中的压力追踪，并按服务器/用户隔离。分数不会写入数据库 — 纯粹在内存中处理，以提升性能。

#### 关键常数

| 常数                         | 值                      | 说明                   |
| ---------------------------- | ----------------------- | ---------------------- |
| `PRESSURE_DECAY_INTERVAL_MS` | 60,000 (60 秒)          | 衰减周期间隔           |
| `PRESSURE_DECAY_AMOUNT`      | 5                       | 每个周期移除的压力点数 |
| `FAST_TRACK_PRESSURE`        | 9999                    | 关键模块的即时最大压力 |
| `MAX_PRESSURE`               | 9999                    | 绝对上限               |
| `DEFAULT_THRESHOLDS`         | 4 个阶段 (25/50/75/100) | 数据库无阈值时的备用值 |

#### 数据结构

```js
// pressureScores: Map<"guildId:userId", { pressure: number, lastUpdated: number }>
const pressureScores = new Map();

// processingMutex: Set<userId> — 防止对同一用户同时进行多项处罚
const processingMutex = new Set();
```

#### `applyPressure(guildId, userId, weight, isCritical, thresholds)`

1. **Fast-track：** 若 `isCritical === true`，将压力设置为 9999，并返回 `{ action: "ban", tier: 4 }`
2. **Mutex 检查：** 若用户目前正在遭受处罚，压力仍会累积，但 `action` 与 `tier` 会以 `null` 返回 (不会递归处罚)
3. **一般流程：** 将权重加到现有条目，或创建新条目。以 MAX_PRESSURE 为上限。
4. **阈值评估：** 调用 `getHighestThreshold(totalPressure, thresholds)` — 依次迭代各阈值，返回满足 `pressure >= threshold.pressure` 的最高等级
5. 返回 `{ totalPressure, action, tier }` — 若未达到任一阈值，action 为 null

#### 衰减系统

`startDecayTimer()` — 60 秒间隔：

1. 迭代所有压力分数
2. 对每个条目，计算自上次更新以来经过的时间
3. 应用 `(elapsed / 60s) * 5` 的衰减
4. 移除已降至 0 的条目
5. 间隔计时器已 unref (不会保持进程运行)

#### Mutex

| 函数                   | 说明                                        |
| ---------------------- | ------------------------------------------- |
| `acquireMutex(userId)` | 若成功获取返回 true，若已被持有则返回 false |
| `releaseMutex(userId)` | 释放 mutex                                  |
| `isMutexed(userId)`    | 不获取 mutex 的情况下进行检查               |

#### 查询辅助函数

| 函数                                    | 说明                                                           |
| --------------------------------------- | -------------------------------------------------------------- |
| `getThresholdAction(db, guildId, tier)` | 按等级查询数据库的阈值动作，并回退到默认值                     |
| `getPressure(guildId, userId)`          | 返回当前压力 (或 0)                                            |
| `getAllPressureScores()`                | 返回 `[{ guildId, userId, pressure, lastUpdated }]` 供调试使用 |
| `resetPressureState()`                  | 清除所有状态，停止衰减计时器 (供测试使用)                      |

### 3.3 语言环境 (`src/core/locale.js`)

提供按服务器区分语言的 i18n 系统。语言环境文件以 JSON 键值映射表的形式存放在 `src/locales/`。

#### 主要导出项

| 导出项                      | 说明                                                     |
| --------------------------- | -------------------------------------------------------- |
| `t(lang, key, vars?)`       | 以指定语言翻译对应的键，可选择插入变量                   |
| `getGuildLanguage(db, id)`  | 获取服务器已配置的语言 (默认为 `"en"`)                   |
| `resolveInteractionLang()`  | 从交互中解析语言 (服务器设置或用户语言环境)              |
| `localizations(key, vars?)` | 从所有语言环境文件生成 Discord 的 `*_localizations` 对象 |
| `getAvailableLanguages()`   | 列出有语言环境文件的语言，并提供 /language 使用的名称    |

#### 翻译

```js
t("ja", "telemetry.flag.refresh", {
  user: "<@123>",
  userId: "123",
  reasons: "spam",
  multiplier: 2.0,
});
```

- 若缺少译文，则回退到键本身
- 用提供的变量替换 `{{var}}` 占位符
- 支持的语言环境：`en` (英文)、`ja` (日文)、`zh-tw` (繁体中文，台湾)、`zh-cn` (简体中文，中国)
- 新增语言环境只需在 `src/locales/` 放入 JSON 文件，命令构建器会通过 `localizations()` 自动加载
- 启动时会记录缺少的键、不在 en.json 中的键、空值和不支持的文件名
- /language 最多只显示 25 个语言环境 (Discord 的上限)。英文永远排在第一，其余按代码排序。超出的语言环境文件会从此顺序的末尾丢弃，并在日志中记录错误，命令注册仍可正常工作

### 3.4 配置 (`src/config/config.js`)

从项目根目录通过 `dotenv-flow` 加载 `.env`。导出项：

| 导出项        | 来源            | 说明                                 |
| ------------- | --------------- | ------------------------------------ |
| `clientid`    | `CLIENT_ID`     | Discord 应用程序客户端 ID            |
| `token`       | `TOKEN`         | Discord 机器人令牌 (token)           |
| `version`     | `VERSION`       | 机器人版本字符串                     |
| `logWithTime` | `LOG_WITH_TIME` | 是否记录时间戳的布尔值 (默认为 true) |
| `logTimezone` | `LOG_TIMEZONE`  | 记录时间戳的 IANA 时区 (默认为 UTC)  |

`validateConfig()` 会在导入时运行——若缺少 `CLIENT_ID` 或 `TOKEN`，会以代码 1 退出；若缺少 `VERSION`，将显示警告。

---

## 4. 事件

### 4.1 消息创建 (`src/events/messageCreate.js`)

主要的消息处理管道。会在每条服务器消息时触发（不包括机器人消息和私信）。

#### 处理流程

```
messageCreate
  ↓
1. 数据库启动引导 (若无服务器配置则应用 applyStandardProfile)
  ↓
2. 蜜罐检查 → 若触发则 fast-track
  ↓
3. user_profile 审计 (auditAndTrackProfile) → 倍率 + 标记状态
   ↓
4. 提及防护检查 (除 fast-track 外) → @everyone/@here/@role 检测、查询白名单、动态倍率
   ↓
5. 速率检查 (除 fast-track 外) → 令牌消耗、多频道检测
   ↓
6. 正则表达式评估 (除 fast-track 或仅贴纸外) → 每条规则使用一个 Worker 线程
   ↓
7. 用户资料原因收集 → 追加到 flagReasons
  ↓
8. 若任一模块触发动作，则执行处罚
  ↓
9. 将所有标记原因加入遥测队列
```

#### **1. 启动引导**

以服务器 ID 查询 `GuildConfiguration`。若不存在任何数据行，则调用 `applyStandardProfile(guildId)`，将 Standard 配置文件写入正在使用的数据表。接着加载模块权重映射表，并筛选掉已停用的模块。

#### **2. 蜜罐检查**

调用 `checkHoneypot(message, db)` (参见 §5.3)。若已触发且不在白名单中，则调用 `applyPressure(..., isCritical=true)` 进行 fast-track 处罚，并应用已配置的蜜罐动作 (`timeout`、`kick` 或 `ban`，默认为 `ban`)。记录原因：`"sent a message in a restricted channel"`。

#### **3. 用户资料审计**

调用 `auditAndTrackProfile(member, lang, guildId)` (参见 §5.4)。若 user_profile 模块已启用，返回的倍率将应用于速率和正则表达式权重。若已停用，倍率为 1.0。标志 `state` (`new`/`active`/`cleared`/`none`) 决定是否 (重新) 报告标记原因 — 像未设置头像这类持续存在的条件只会标记一次，不会在每条消息上重复标记。

#### **4. 提及防护检查**

调用 `checkMentionGuard(message, lang, whitelists)` (参见 §5.6)，其中 `whitelists` 会通过 `cachedAll` 从 `MentionUserWhitelist`/`MentionRoleWhitelist` 数据表加载。若消息包含 @everyone、@here 或角色提及，且用户不具备管理消息权限，同时也不在白名单中：

- 权重 = `module_weight × mention_multiplier` (mention_multiplier：首次违规为 3.0x，每次重复 +1.0x，上限 5.0x)
- `mention_multiplier` 会按每条正常消息以 `cleanStreak × 0.1` 衰减
- 调用 `applyPressure` 并传入有效权重
- 用户资料倍率不会与提及倍率叠加 (两者相互独立)

#### **5. 速率检查**

调用 `consumeToken(guildId, userId, channelId)` (参见 §5.1)。若超过限制：

- 多频道：压力 = 30 (与模块权重无关)
- 令牌耗尽：压力 = 模块权重 (若无模块则为 5)
- 两种情况都会：权重先乘以倍率，然后调用 `applyPressure`

#### **6. 正则表达式评估**

迭代该服务器数据库中的所有正则表达式规则。针对每条规则，通过 Worker 线程调用 `evaluateRegex(pattern, content)` (参见 §5.2)。若匹配：

- 权重 = `rule.threat_weight * multiplier`
- 以该权重调用 `applyPressure`
- 在第一次匹配时中断

#### **7. 用户资料原因**

所有用户资料原因 (例如"account too young", "no avatar set") 都会追加到 flagReasons。

#### **8. 处罚执行** (`executeSanction`)

当 `highestAction.action` 不为 null 时调用：

1. 检查 `member.moderatable` — 若为 false 则中止 (角色层级使该动作无法执行)
2. 从 ThresholdActions 查询该等级的 `message_delete_seconds`
3. 获取 mutex — 若已被持有则跳过 (另一项处罚已在进行中)
4. **删除触发的消息**
5. 在执行动作前，先给用户发送包含原因文本的私信：
   - **warn:** 以私信发送警告文字，并在频道中发送限时通知
   - **mute:** 以私信发送原因 + 固定 10 分钟时长，应用 10 分钟超时处罚，并发送限时通知
   - **timeout:** 以私信发送原因 + 已配置的蜜罐时长，应用该超时处罚
   - **kick:** 以私信发送原因 + 重新加入链接，踢出成员
   - **ban:** 以私信发送原因 + 申诉联系信息，以 `deleteMessageSeconds` (限制在 0–604800 之间) 封禁成员
   - 若无法发送私信，`timeout`、`kick` 和 `ban` 动作会改为在频道中发布备用通知
6. 将动作遥测数据加入队列
7. 在 `finally` 代码块中释放 mutex

#### `sendTimedNotice(message, text, deleteSeconds)`

向频道发送一条通知，并在 N 秒后自动删除。

#### `safeExecute(fn)`

将任何 Discord API 调用封装在 try/catch 中——失败时返回 null（避免 API 错误导致程序崩溃）。

### 4.2 交互创建 (`src/events/interactionCreate.js`)

轻量路由器。它会记录调用情况、处理自动补全，然后将斜杠命令分发到 `src/handlers/`。每条命令的具体实现位于各自的模块中——`/config` 子命令在 `configRoutes` 中以 `<group>:<subcommand>` 为键，任何未匹配的命令都会收到临时的 `reply.unknownCommand` 回复。

#### 路由表

| 交互          | 处理函数                |
| ------------- | ----------------------- |
| 自动补全      | `handleAutocomplete`    |
| `/config *`   | `handleConfigCommand`   |
| `/actions *`  | `handleActionsCommand`  |
| `/language`   | `handleLanguageCommand` |
| `/profiles *` | `handleProfilesCommand` |
| `/raid *`     | `handleRaidCommand`     |
| `/debug`      | `handleDebugCommand`    |
| `/help`       | `handleHelpCommand`     |

#### 自动补全 (`handleAutocomplete`)

- **profiles (apply/remove)：** 按服务器 ID 及名称的部分匹配查询 `ConfigProfiles`
- **config regex (edit/delete)：** 按服务器 ID 及标识符的部分匹配查询 `RegexRules`

#### 配置命令 (`handleConfigCommand`)

通过 `src/handlers/config/index.js` 中的 `configRoutes` 分发；每个子命令都有专属模块 (命令构建器请参见 §6.1)：

| 子命令                   | 说明                                                                |
| ------------------------ | ------------------------------------------------------------------- |
| `modules toggle`         | 启用/停用模块 (upsert 到 ModuleWeights)                             |
| `modules weight`         | 设置模块权重 (upsert)                                               |
| `modules critical`       | 切换 critical 标志                                                  |
| `thresholds assign`      | 设置压力等级→动作映射                                               |
| `regex create`           | 开启用于创建新规则的模态框                                          |
| `regex list`             | 以纯文本列出所有规则                                                |
| `regex edit`             | 开启预填规则数据的模态框                                            |
| `regex delete`           | 按标识符删除规则                                                    |
| `honeypot set`           | 设置蜜罐频道                                                        |
| `honeypot action`        | 设置触发时应用的处罚 (`timeout`、`kick` 或 `ban`)                   |
| `honeypot duration`      | 以分钟为单位设置超时时长 (1–40320，以秒为单位存储)                  |
| `logchannel set`         | 设置遥测日志频道                                                    |
| `mention-whitelist user` | 将用户加入/移出提及白名单 (该用户可 ping 任何角色)                  |
| `mention-whitelist role` | 将角色加入/移出提及白名单 (任何人都可 ping 该角色)                  |
| `mention-whitelist list` | 列出白名单中的用户与角色                                            |
| `branding avatar`        | 从附件设置机器人的服务器专属头像 (PNG/JPG/GIF，≤ 8 MB)              |
| `branding banner`        | 从附件设置机器人的服务器专属横幅 (PNG/JPG/GIF，≤ 8 MB)              |
| `branding reset`         | 清除一张或两张服务器专属图片，并回退到全局图片                      |
| `view`                   | 完整嵌入消息：常规配置、模块状态、阈值、正则表达式、压力→动作映射表 |

`/config view` 嵌入消息：

- 显示配置文件名称、日志频道、申诉/重新加入链接、蜜罐频道
- 在频道行下方显示已配置的蜜罐动作，例如 `Honeypot action: Timeout (10 min)` 或 `Honeypot action: Ban`
- 模块字段：每个模块 3 列 (emoji+名称、权重、critical)
  - `regex` 以规则权重的最小~最大范围显示权重
  - `user_profile` 以“倍率”字段显示值和等级明细
  - `mention_guard` 以有效压力范围 (权重 × 3.0~5.0) 作为权重显示
- 阈值表，包含等级、压力、动作和删除秒数
- 正则表达式规则列表（模式截断到 50 个字符）
- 压力 → 动作映射表，显示每个等级的范围
- 提及白名单字段：列出白名单中的用户与角色
- 服务器头像/横幅行会显示 `Set` 或 `Not set`，并实时从服务器成员对象读取

品牌设置变更会调用 `PATCH /guilds/{id}/members/@me` (`guild.members.editMe`)，且
每个服务器每 5 分钟只能变更一次，受到速率限制。本地不会存储任何数据：当前的
头像与横幅会从缓存的服务器成员对象读取，而重置时会发送 `null`，使 Discord
回退到机器人的全局图片。`image/webp` 与 `image/avif` 会被拒绝；仅接受 PNG、
JPG 与 GIF。Discord 返回的 429 会附带以分钟为单位的 `retry_after` 一并报告。

#### 动作命令 (`handleActionsCommand`)

| 子命令    | 说明                                                                       |
| --------- | -------------------------------------------------------------------------- |
| `appeal`  | 设置申诉联系信息 (显示于封禁私信中)                                        |
| `rejoin`  | 设置重新加入邀请链接 (显示于踢出私信中)                                    |
| `ban`     | 手动封禁，可选择删除过去的消息 (权限检查：BanMembers)                      |
| `refresh` | 以 `auditAndTrackProfile` 扫描所有缓存的服务器成员，将有标记的结果加入队列 |

`refresh` 处理函数会先延迟回复（这可能需要一些时间），遍历 `interaction.guild.members.cache`，对每位非机器人成员调用 `auditAndTrackProfile`，并将标记遥测数据加入队列——`state === "new"` 的条目会报告标记原因，`state === "cleared"` 的条目会通过已清除标记的回复报告此前已解决的原因。

#### 配置文件命令 (`handleProfilesCommand`)

| 子命令    | 说明                                                                   |
| --------- | ---------------------------------------------------------------------- |
| `list`    | 列出所有配置文件的嵌入消息，当前配置文件标有 📌，锁定的配置文件标有 🔒 |
| `current` | 纯文本：当前配置文件名称                                               |
| `create`  | 将目前配置快照保存为新的配置文件                                       |
| `apply`   | 应用已保存的配置文件 (Standard 使用 `applyStandardProfile`)            |
| `export`  | 将目前配置快照编码为 Base64                                            |
| `import`  | 解码并预览已编码的配置                                                 |
| `remove`  | 删除配置文件 (Standard 等锁定配置文件无法移除)                         |

#### 突袭命令 (`handleRaidCommand`)

| 子命令   | 说明                                 |
| -------- | ------------------------------------ |
| `stage`  | 通过 `setRaidStage` 设置突袭阶段 0–3 |
| `status` | 显示当前的突袭阶段                   |

#### 调试命令 (`handleDebugCommand`)

完整的系统状态嵌入消息：

- 配置文件、突袭阶段、成员数、队列长度、运行时长
- 模块表：名称、权重/critical/启用状态 (regex 显示权重范围，user_profile 显示阶段，mention_guard 显示有效压力范围)
- 阈值：阶段 → 压力/动作/删除秒数
- 正则表达式规则：标识符、权重、critical
- 当前活跃的压力分数：用户提及、压力、距上次更新的秒数

### 4.3 服务器成员加入 (`src/events/guildMemberAdd.js`)

在新成员加入服务器时触发：

1. 跳过机器人用户
2. 检查该服务器是否已启用 `user_profile` 模块
3. 若已启用，调用 `auditAndTrackProfile(member, lang, guildId)` — 带有持续性标记条件 (账号太新、未设置头像) 加入的成员只会被标记一次 (state 为 `new`)，而此前已跟踪的成员若带着已解决的条件加入，则会产生 `cleared` 遥测条目
4. 若 state 为 `new` (或 `cleared`)，将对应的标记遥测条目加入队列

### 4.4 模态框提交 (`src/events/modalSubmit.js`)

处理正则表达式模态框的提交。

#### 创建模态框 (`customId: "regex_create_modal"`)

字段：`rule_identifier` (短文本)、`pattern` (段落)、`threat_weight` (短文本，可选)

1. 验证标识符与模式都已提供
2. 以 `new RegExp(pattern)` 测试模式 — 无效的正则表达式会被拒绝
3. Upsert 到 RegexRules（冲突时插入或更新）

#### 编辑模态框 (`customId: "regex_edit_modal_<identifier>"`)

字段：`pattern` (段落，已预填)、`threat_weight` (短文本，已预填)、`is_critical` (短文本："yes"/"no"，已预填)

1. 从 customId 后缀提取标识符
2. 验证模式已提供且为有效的正则表达式
3. 更新现有规则 (pattern、threat_weight、is_critical)

---

## 5. 模块

### 5.1 速率令牌桶 (`src/modules/velocityBucket.js`)

令牌桶速率限制。每位用户 (在每个服务器中) 都有一个令牌桶。令牌以每秒 1 个的速度补充，上限容量为 20。

#### 常数

| 常数                         | 值    | 说明                     |
| ---------------------------- | ----- | ------------------------ |
| `DEFAULT_BUCKET_CAPACITY`    | 20    | 每个令牌桶的最大令牌数   |
| `DEFAULT_REFILL_RATE`        | 1     | 每个补充周期新增的令牌数 |
| `DEFAULT_REFILL_INTERVAL_MS` | 1000  | 补充周期间隔             |
| `TOKEN_COST_PER_ACTION`      | 1     | 每条消息消耗的令牌数     |
| `EXCEED_PRESSURE`            | 5     | 令牌桶耗尽时施加的压力   |
| `MULTI_CHANNEL_PRESSURE`     | 30    | 多频道快速连发的压力     |
| `MULTI_CHANNEL_WINDOW_MS`    | 20000 | 多频道检测的回溯窗口     |
| `MULTI_CHANNEL_THRESHOLD`    | 3     | 触发所需的窗口内频道数   |

#### 数据结构

```js
// buckets: Map<"guildId:userId", { tokens: number, lastRefill: number }>
const buckets = new Map();

// channelActivity: Map<"guild:user", Map<channelId: string, lastSeen: timestamp>>
const channelActivity = new Map();
```

#### `consumeToken(guildId, userId, channelId)`

1. 获取或创建令牌桶 (初始令牌数 = 容量)
2. 根据经过时间补充待补充的令牌
3. 追踪频道活动 — 计算 20 秒窗口内的活跃频道数
4. 若有 ≥3 个活跃频道 → 消耗 1 个令牌，返回 `{ exceeded: true, pressure: 30, multiChannel: true }` (消耗令牌可避免多频道触发与令牌耗尽压力叠加)
5. 若令牌不足 → 返回 `{ exceeded: true, pressure: 5, multiChannel: false }`
6. 其余情况：消耗 1 个令牌，返回 `{ exceeded: false, pressure: 0, remaining: tokens }`

#### 计时器

`startRefillTimer()`——1 秒间隔，为所有令牌桶各补充 1 个令牌，并移除已达容量的令牌桶。  
`stopRefillTimer()` — 清除间隔计时器。  
两个计时器都已 unref。

#### 测试辅助函数

`resetBucket(guildId, userId)` — 清除该用户的令牌桶与频道活动。  
`resetAllBuckets()` — 清除所有状态，停止计时器 (供测试使用)。

### 5.2 正则表达式沙盒 (`src/modules/regexSandbox.js` + `regexWorker.js`)

在 **Worker 线程**内安全地评估消息内容是否匹配正则表达式模式。防止 ReDoS 攻击与正则表达式漏洞利用。

#### `evaluateRegex(pattern, content, options)`

1. **防护子句：** 若内容为空，立即返回 `{ matched: false }` — 不会创建 Worker
2. 从 `regexWorker.js` 创建 Worker，并以 `{ pattern, content }` 作为 `workerData`
3. 设置超时 (默认为 2000ms) — 若 Worker 未及时响应，则将其终止并返回 `{ matched: false, error: "Regex evaluation timed out" }`
4. 当 Worker 发出 `message` 时 → 以 `{ matched: result.matched }` 解析完成
5. 当 Worker 发出 `error` 时 → 以 `{ matched: true, fastTrack: true, error: err.message }` 解析完成 (保守做法：将错误视为匹配)
6. 当 Worker 以非零退出码 `exit` 时 → 以相同方式解析完成

#### Worker (`regexWorker.js`)

接收 `workerData.pattern` 与 `workerData.content`，创建 `new RegExp(pattern, "gi")`，以 `regex.test(content)` 进行测试，并将结果返回父线程。若正则表达式抛出错误 (无效模式、灾难性回溯)，则捕获错误并返回 `{ matched: true, fastTrack: true }`。

### 5.3 蜜罐陷阱 (`src/modules/honeypotTrap.js`)

当非管理员用户在指定的蜜罐频道发送消息时，触发 fast-track 处罚。处罚可按每个服务器单独设置：`timeout`、`kick` 或 `ban` (默认为 `ban`)。

#### `checkHoneypot(message, db)`

1. 查询 `GuildConfiguration` 的 `honeypot_channel_id`
2. 若未配置蜜罐 → `{ triggered: false }`
3. 若消息频道不是蜜罐频道 → `{ triggered: false }`
4. 若作者具备 Administrator 权限 → `{ triggered: true, whitelisted: true }` (绕过)
5. 其余情况 → `{ triggered: true, whitelisted: false }`

调用方 (messageCreate.js) 只会在 `triggered && !whitelisted` 时采取行动，并应用该服务器已配置的蜜罐动作 (`timeout`、`kick` 或 `ban`，默认为 `ban`)。

### 5.4 用户资料 (`src/modules/userProfile.js`)

审计服务器成员的账号年龄与头像状态，生成压力倍率和人类可读的原因，并在内存中跟踪标记状态，使持续存在的条件只会被标记一次。

```js
// profileFlags: Map<"guildId:userId", { reasons: string[], flaggedAt: number }>
const profileFlags = new Map();
```

#### `auditAndTrackProfile(member, lang, guildId)`

返回 `{ multiplier: number, reasons: string[], state: string }`，其中 state 为下列其中之一：

| 状态      | 意义                                                            |
| --------- | --------------------------------------------------------------- |
| `new`     | 条件存在且先前未被标记 — 由调用方报告标记原因                   |
| `active`  | 条件存在且已标记 — 不会重新标记 (处于生效期间倍率仍会应用)      |
| `cleared` | 先前被标记的用户条件已解决 — 返回之前的原因，供“已清除”报告使用 |
| `none`    | 无任何条件 (或模块已停用)                                       |

检查两项条件：

- **账号年龄：** `createdTimestamp < 7 days` → 原因："account too young (X.X days < 7 days)"
- **头像：** `member.user.avatar === null` → 原因："no avatar set"

**倍率阶段：**

| 条件                             | 倍率 |
| -------------------------------- | ---- |
| 正常 (有头像，账号年龄 ≥7 天)    | 1.0x |
| 仅未设置头像                     | 1.2x |
| 仅账号太新                       | 1.5x |
| 两者都是 (账号太新 + 未设置头像) | 2.0x |

若 `user_profile` 模块已启用，速率与正则表达式权重会乘以该倍率。若已停用 → 倍率强制为 1.0。

#### 内存管理

- 映射表上限为 `MAX_PROFILE_FLAG_ENTRIES` — 超出时会淘汰最旧的条目 (依 `flaggedAt`)，并记录淘汰数量
- `resetProfileFlags()` — 清除所有内存中的标记状态 (供测试使用)

### 5.5 突袭防护 (`src/modules/raidProtection.js`)

具备自动检测与手动覆盖功能的三阶段突袭升级系统。

#### 状态

突袭状态会存放在两个位置：

- **内存中：** `Map<guildId, { stage, spikeCount, spikeWindowStart }>` — 供快速访问
- **数据库：** `RaidState` 数据表 — 在重新启动后保存阶段与权限备份

#### 阶段定义

| 阶段                 | 效果                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 0 (未激活)           | 还原所有变更                                                                                                       |
| 1 (慢速模式 30 分钟) | 备份权限，并对所有文本频道设置 1800 秒慢速模式                                                                     |
| 2 (慢速模式 2 小时)  | 若从 0 升级而来，则备份权限。并对所有文本频道设置 7200 秒慢速模式                                                  |
| 3 (封锁)             | 从备份还原，对所有文本频道停用 @everyone 的 `SEND_MESSAGES`，并创建所有人都具有发送消息权限的 `#raid-temp-channel` |

#### `setRaidStage(guild, targetStage, db)`

1. 若当前阶段 === 目标阶段，则不执行任何动作
2. 调用 `executeStageTransition(guild, fromStage, toStage, db)`：
   - **0→1:** backupPermissions + setSlowmode(1800)
   - **0/1→2:** backupPermissions (若从 0 而来) + setSlowmode(7200)
   - **any→3:** restoreFromBackup + disableEveryoneSend + ensureRaidChannel
   - **any→0:** revertAll (restoreFromBackup + clearSlowmode + 删除临时频道 + 删除 RaidState 数据行)
3. 更新内存中的状态
4. 持久化到数据库

#### 自动检测

`startRaidDetection()` — 每 30 秒检查一次尖峰计数的间隔计时器：

| 阶段 | 尖峰阈值          | 升级至 |
| ---- | ----------------- | ------ |
| 0    | 60 秒内 10 次尖峰 | 阶段 1 |
| 1    | 60 秒内 20 次尖峰 | 阶段 2 |
| 2    | 60 秒内 30 次尖峰 | 阶段 3 |

- 尖峰会在每次执行处罚时，由 `messageCreate.js` 调用 `recordSpike(guildId)` 记录
- 当超过阈值时，内部会调用 `escalate()` (不检查权限)
- 无活动经过 60 秒后，窗口会重置

#### `recordSpike(guildId)`

为服务器增加尖峰计数，若无现有状态条目则创建一个新条目。

#### 权限备份/还原

`backupPermissions(guild, db)`：遍历所有文本频道，提取每个频道的权限覆盖项 (id、type、allow 位字段、deny 位字段) 与 `rateLimitPerUser`，以 JSON 形式存放在 `RaidState.backup_json`。

`restoreFromBackup(guild, db)`：解析备份 JSON，遍历各频道，将每个覆盖项的 `SendMessages` 与 `ViewChannel` 覆盖值重置为 null (继承)。

#### 辅助函数

| 函数                          | 说明                                                                                |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `setSlowmode(guild, seconds)` | 对所有文本频道设置慢速模式                                                          |
| `clearSlowmode(guild)`        | 将慢速模式重置为 0                                                                  |
| `disableEveryoneSend(guild)`  | 对所有文本频道将 @everyone 设为 `SendMessages: false`                               |
| `ensureRaidChannel(guild)`    | 若不存在则创建 `#raid-temp-channel`（所有人均具有 ViewChannel + SendMessages 权限） |
| `revertAll(guild, db)`        | 还原权限、清除慢速模式、删除临时频道、删除 RaidState 数据行                         |
| `getRaidStage(guildId)`       | 从内存返回当前阶段 (默认为 0)                                                       |

---

### 5.6 提及防护 (`src/modules/mentionGuard.js`)

检测非管理员用户发送的 @everyone、@here 与角色提及。具备管理消息权限或 Administrator 权限的用户可豁免。

#### 状态

```js
// mentionState: Map<"guildId:userId", { multiplier: number, cleanStreak: number }>
const mentionState = new Map();
```

#### `checkMentionGuard(message, lang, whitelists)`

`whitelists` 是从 `MentionUserWhitelist` / `MentionRoleWhitelist` 数据表加载的 `{ userWhitelist?: Set<string>, roleWhitelist?: Set<string> }`：

- `userWhitelist` — 白名单中的用户可豁免**角色提及**标记 (可 ping 任何角色)。`@everyone`/`@here` 仍会标记他们
- `roleWhitelist` — 白名单中的角色对**所有人**都可豁免 (任何人都可 ping 该角色)
- 混合提及 (包含白名单与非白名单角色) 只会标记非白名单角色

1. **权限检查：** 若用户具备 `ManageMessages` 或 `Administrator` → 豁免
2. **白名单检查：** 非白名单的角色提及不会纳入考虑 (见上)
3. **提及检测：** 检查 `message.mentions.everyone`、`message.mentions.here`，以及非白名单的 `message.mentions.roles`
4. **若已触发** (检测到提及 + 未获豁免)：
   - 首次违规：设置 `multiplier = 3.0`
   - 重复违规：`multiplier += 1.0` (上限为 5.0)
   - 返回 `{ triggered: true, multiplier, reasons }`
5. **若未触发**，但用户处于生效状态：
   - 增加 `cleanStreak`
   - 衰减 `multiplier -= cleanStreak × 0.1` (下限为 1.0)
   - 当倍率 ≤ 1.0 时移除该条目

#### 倍率行为

| 违规                        | 倍率        | 有效压力 (权重 10)         |
| --------------------------- | ----------- | -------------------------- |
| 首次提及                    | 3.0x        | 30p                        |
| 第二次提及 (无正常消息)     | 4.0x        | 40p                        |
| 第三次以上提及 (无正常消息) | 5.0x (上限) | 50p                        |
| 经过 3 条正常消息后         | ~2.4x       | 24p (低于 T1 — 不采取动作) |

倍率与 user_profile 倍率**相互独立**——profile_mult 不会与 mention_mult 叠加。

#### 常数

| 常数                      | 值  | 说明                                             |
| ------------------------- | --- | ------------------------------------------------ |
| `MENTION_BASE_MULTIPLIER` | 3.0 | 首次提及时的起始倍率                             |
| `MAX_MENTION_MULTIPLIER`  | 5.0 | 重复违规者的上限                                 |
| `CLEAN_DECAY_PER_MESSAGE` | 0.1 | 每条正常消息的基本衰减量，按连续正常消息次数调整 |

---

## 6. 命令

### 6.1 配置 (`src/commands/configuration.js`)

斜杠命令构建器：`/config` (需要 Administrator 权限)。

**子命令群组：** `modules`、`thresholds`、`regex`、`honeypot`、`logchannel`、`mention-whitelist`、`branding`
**直接子命令：** `view`

命令结构：

```
/config modules toggle <module> <enabled>
/config modules weight <module> <value>
/config modules critical <module> <critical>
/config thresholds assign <tier> <pressure> [delete_seconds]
/config regex create
/config regex list
/config regex edit <identifier>
/config regex delete <identifier>
/config honeypot set <channel>
/config honeypot action <timeout|kick|ban>
/config honeypot duration <minutes>
/config logchannel set <channel>
/config mention-whitelist user <add|remove> <user>
/config mention-whitelist role <add|remove> <role>
/config mention-whitelist list
/config branding avatar <file>
/config branding banner <file>
/config branding reset <avatar|banner|both>
/config view
```

模块选项：`user_profile`、`velocity`、`honeypot`、`regex`、`mention_guard`  
等级选项：1 (warn)、2 (mute)、3 (kick)、4 (ban)  
蜜罐动作选项：`timeout`、`kick`、`ban` (默认为 `ban`)  
蜜罐时长：1–40320 分钟 (以秒为单位存储；仅供 `timeout` 动作使用)  
品牌重置选项：avatar、banner、both

### 6.2 申诉 (`src/commands/appeals.js`)

斜杠命令构建器：`/actions` (需要 BanMembers 权限)。

```
/actions appeal <message>
/actions rejoin <link>
/actions ban <user> [delete_past_hours]
/actions refresh
```

### 6.3 配置文件 (`src/commands/profiles.js`)

斜杠命令构建器：`/profiles` (需要 Administrator 权限)。

```
/profiles list
/profiles current
/profiles create <name>
/profiles apply <name>      (自动补全)
/profiles export
/profiles import <encoded>
/profiles remove <name>     (自动补全)
```

### 6.4 突袭 (`src/commands/raid.js`)

斜杠命令构建器：`/raid` (需要 Administrator 权限)。

```
/raid stage <0|1|2|3>
/raid status
```

等级选项及说明：

- 0：阶段 0——未激活
- 1：阶段 1 — 慢速模式 30 分钟
- 2：阶段 2 — 慢速模式 2 小时
- 3：阶段 3——封锁

### 6.5 调试 (`src/commands/debug.js`)

斜杠命令构建器：`/debug` (需要 Administrator 权限)。

返回完整的系统状态嵌入消息，显示模块、阈值、正则表达式规则、当前活跃的压力分数、突袭状态、遥测队列长度、运行时长和成员数，以及机器人的服务器专属资料（头像和横幅的哈希值，截断到 8 个字符，或显示 `Not set`)。

### 6.6 帮助 (`src/commands/help.js`)

斜杠命令构建器：`/help` (无权限限制)。

显示包含下列内容的嵌入消息：

- 机器人版本 (`EXIA v{version}`, discord.js v{djsVersion})
- 全部 7 个斜杠命令的摘要与简短说明
- 链接到英文和日文文档

### 6.7 语言 (`src/commands/language.js`)

斜杠命令构建器：`/language` (需要 Administrator 权限)。

```
/language <language>
```

语言选项由语言环境文件生成（目前为 `en`、`ja`、`zh-cn`、`zh-tw`，最多 25 个，英文排在最前）。将服务器的语言偏好持久化到数据库。之后所有嵌入消息和遥测数据都会使用所选语言。

---

## 7. 工具

### 7.1 CLOG (`src/utils/clog.js`)

带彩色输出和时间戳的控制台日志包装函数。在整个代码库中取代直接调用 `console.log`/`console.warn`/`console.error` 的写法。

#### 使用方式

```js
clog(console.log, "message");
clog(console.warn, "warning: %s", detail);
clog(console.error, "error:", err);
```

#### 行为

- 在消息前方加上时间戳：`YYYY-MM-DD HH:mm:ss.SSS [INFO] message`
- 时间戳遵循 `LOG_TIMEZONE` 环境变量 (默认为 UTC)，若 `LOG_WITH_TIME=false` 则停用
- 颜色编码：INFO=蓝色、WARN=黄色、ERROR=红色 (ANSI 转义码)
- 所有参数都会转发到原始的控制台函数

### 7.2 遥测队列 (`src/utils/telemetryQueue.js`)

批量嵌入消息日志系统。它会将条目加入内存队列，并每 5 秒刷新到每个服务器已配置的日志频道。

#### 队列类别

| 类别      | 内容                                            |
| --------- | ----------------------------------------------- |
| `action`  | 已执行的处罚 (warn/mute/kick/ban)               |
| `flag`    | 用户标记（加入/刷新时的用户资料审计、自动刷新） |
| `command` | 命令使用情况 （尚未由任何处理函数加入队列）     |

#### `startTelemetryFlusher(client)`

启动每 5 秒一次的间隔计时器，执行下列动作：

1. 查询所有已设置 `log_channel_id` 的服务器
2. 对每个服务器：清空所有队列，按 `• **CATEGORY** message` 格式编排
3. 以 Discord 嵌入消息发送 (标题为 "EXIA Telemetry"，并带时间戳)
4. 处理字段限制：每条消息最多 25 个条目或 1024 个字符，自动分块

#### `enqueue(category, message)`

将条目加入指定的队列。无效的类别会被静默忽略。

#### `getQueueLength()`

返回所有队列中待处理条目的总数 (供 /debug 使用)。

### 7.3 查询缓存 (`src/utils/queryCache.js`)

具有 TTL 的内存查询缓存，供数据库读取使用。可减少热门路径上重复的 SQLite 查询。

| 导出项              | 说明                                             |
| ------------------- | ------------------------------------------------ |
| `cachedGet(db, fn)` | 执行 `fn(db)`，并按函数标识 + 数据库状态缓存结果 |
| `cachedAll(db, fn)` | 与 `cachedGet` 相同，但适用于多行结果            |
| `invalidateCache()` | 清除所有缓存条目                                 |

- **最大条目数：** 10,000 (通过 `evictIfNeeded()` 淘汰最旧的条目)
- **TTL：** 每个条目 5 分钟
- 使用位置：`messageCreate.js`（模块权重、阈值）、`handlers/`（服务器配置）、`guildMemberAdd.js`（模块权重检查）

### 7.4 回复辅助函数 (`src/utils/reply.js`)

所有命令处理函数共用的小型包装函数。

| 导出项                                      | 说明                                  |
| ------------------------------------------- | ------------------------------------- |
| `replyEphemeral(interaction, lang, key, v)` | 以临时回复发送本地化消息              |
| `replyUnknownSubcommand(interaction, lang)` | 临时的 `reply.unknownSubcommand` 通知 |

### 7.5 配置快照 (`src/utils/configSnapshot.js`)

供 `/profiles create`、`apply` 和 `export` 使用的配置文件快照/还原功能。

| 导出项                          | 说明                                                            |
| ------------------------------- | --------------------------------------------------------------- |
| `snapshotConfig(db, guildId)`   | 将 ModuleWeights、ThresholdActions 和 RegexRules 读取为一个对象 |
| `restoreConfig(db, guildId, d)` | 在单个事务中替换上述数据表，然后使缓存失效                      |

---

## 8. 通信流程

### 消息处理管道

```
Discord Gateway
    ↓
client.on(Events.MessageCreate)
    ↓
handleMessageCreate(message)
    ↓
1. 启动引导：获取/创建服务器配置 + 模块权重 + 阈值
    ↓
2. honeypotTrap.checkHoneypot(message, db)
    ↓ 已触发？ → applyPressure(isCritical=true) → fastTrack=true
    ↓
3. userProfile.auditAndTrackProfile(member, lang, guildId) → { multiplier, reasons, state }
    ↓
4. 加载提及白名单 (cachedAll) → checkMentionGuard(message, lang, whitelists)
    ↓ 已触发？ → weight = module_weight * mention_multiplier → applyPressure
    ↓
5. velocityBucket.consumeToken(guildId, userId, channelId)
    ↓ 已超过？ → weight *= multiplier → applyPressure
    ↓
6. regexSandbox.evaluateRegex(pattern, content) [Worker 线程]
    ↓ 已匹配？ → weight = rule.threat_weight * multiplier → applyPressure
    ↓
7. 将 profile.reasons 收集到 flagReasons (仅当 state === "new" 时)
    ↓
8. highestAction.action 存在？
    ├── 是 → executeSanction:
    │   ├── 删除消息
    │   ├── 以私信将原因发送给用户
    │   ├── 应用动作 (warn/mute/timeout/kick/ban)
    │   ├── recordSpike(guildId)
    │   └── enqueue(action, ...)
    └── 否 → 跳过
    ↓
9. flagReasons.length > 0？ → enqueue(flag, ...)
    │   state === "cleared" → 加入已清除标记条目 (reply.flag.cleared)
    ↓
完成。 ← 消息处理函数返回
```

### 交互路由

```
Discord Gateway
    ↓
client.on(Events.InteractionCreate)
    ↓
handleInteractionCreate(interaction)
    ↓
isAutocomplete?
├── 是 → handleAutocomplete(interaction)
│   ├── profiles apply/remove → 查询 ConfigProfiles → 回复
│   └── config regex edit/delete → 查询 RegexRules → 回复
└── 否 → isChatInputCommand?
    ├── 是 → COMMANDS[interaction.commandName](interaction, db)
    │   ├── "config"    → handleConfigCommand(interaction, db)  → configRoutes
    │   ├── "actions"   → handleActionsCommand(interaction, db)
    │   ├── "language"  → handleLanguageCommand(interaction, db)
    │   ├── "profiles"  → handleProfilesCommand(interaction, db)
    │   ├── "raid"      → handleRaidCommand(interaction, db)
    │   ├── "debug"     → handleDebugCommand(interaction, db)
    │   ├── "help"      → handleHelpCommand(interaction, db)
    │   └── (无对应条目)   → replyEphemeral(reply.unknownCommand)
    └── 否 → 忽略
```

### 突袭检测流程

```
recordSpike(guildId) [由 executeSanction 调用]
    ↓
raidState Map：增加 spikeCount
    ↓
startRaidDetection() [30 秒间隔]
    ↓
对每个阶段 < 3 的服务器：
    ↓
    窗口已过期 (>60s)？
    ├── 是 → 将 spikeCount 重置为 0，重置 windowStart
    └── 否 → spikeCount ≥ 阈值？
        ├── 是 → escalate(guildId, nextStage)
        │   ├── executeStageTransition (应用慢速模式/封锁)
        │   ├── 更新内存状态
        │   ├── 将 RaidState 持久化到数据库
        │   └── enqueue(action, "突袭自动升级...")
        └── 否 → 继续
```

---

## 9. 运行应用程序

### 前置条件

- Node.js 26 + pnpm 11.22 (通过 corepack)
- Docker (可选，适用于容器化部署)
- 具有以下 Intents 的 Discord 机器人令牌和客户端 ID：Guilds、GuildMessages、MessageContent、GuildMembers、GuildMessageReactions、GuildModeration

### 快速开始（本地）

```bash
cp .env.example .env
# 编辑 .env，填入你的 CLIENT_ID 与 TOKEN
pnpm install
pnpm dev
```

### Docker

```bash
docker compose up -d --build
```

机器人会在 `ClientReady` 时全局注册 7 个斜杠命令。SQLite 数据会持久化在名为 `exia_data` 的命名卷中。

### 测试

```bash
pnpm test          # 运行所有测试
pnpm test:watch    # 监视模式
pnpm lint          # Prettier 检查 + ESLint
```

当前的测试套件（共 139 个测试）：

- `pressureEngine.test.js` — applyPressure、衰减、mutex、fast-track、多服务器隔离
- `velocityBucket.test.js` — 令牌消耗、补充、多频道检测 (包括跨越 20 秒窗口的节奏化垃圾消息)、自动移除
- `regexSandbox.test.js` — 模式匹配、空内容防护、超时
- `honeypotTrap.test.js` — 频道检测、管理员白名单、未配置的情况
- `userProfile.test.js` — 倍率等级、原因生成、标记状态转换 (new/active/cleared)
- `mentionGuard.test.js` — @everyone/@here/@role 触发、豁免、白名单行为、升级、衰减、上限
- `telemetryQueue.test.js` — 入队、刷新、分块、字段限制
- `locale.test.js` — 翻译、备用、插值、服务器语言解析
- `queryCache.test.js` — 缓存、淘汰、失效
- `raidProtection.test.js` — 阶段转换、自动检测、权限备份/还原、尖峰窗口

### 关闭

在 `SIGINT`/`SIGTERM` 时优雅关闭：销毁 Discord 客户端，干净退出。未处理的拒绝 (rejections) 和客户端错误会被记录，但不会导致进程崩溃。
