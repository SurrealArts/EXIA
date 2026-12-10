# EXIA — 完整專案文件

**版本:** 1.4.1  
**技術堆疊:** Node.js 26 + Discord.js v14 + better-sqlite3 (SQLite, WAL 模式)  
**套件管理工具:** pnpm 11.22 (僅 ESM)  
**進入點:** `src/index.js`

---

## 目錄

1. [專案結構](#1-專案結構)
2. [環境與建置工具鏈](#2-環境與建置工具鏈)
3. [核心引擎](#3-核心引擎)
   - 3.1 資料庫 (`src/core/database.js`)
   - 3.2 壓力引擎 (`src/core/pressureEngine.js`)
   - 3.3 語系 (`src/core/locale.js`)
   - 3.4 設定 (`src/config/config.js`)
4. [事件](#4-事件)
   - 4.1 訊息建立 (`src/events/messageCreate.js`)
   - 4.2 互動建立 (`src/events/interactionCreate.js`)
   - 4.3 伺服器成員加入 (`src/events/guildMemberAdd.js`)
   - 4.4 模態框提交 (`src/events/modalSubmit.js`)
5. [模組](#5-模組)
   - 5.1 速率權杖桶 (`src/modules/velocityBucket.js`)
   - 5.2 正規表示式沙盒 (`src/modules/regexSandbox.js` + `regexWorker.js`)
   - 5.3 蜜罐陷阱 (`src/modules/honeypotTrap.js`)
   - 5.4 使用者設定檔 (`src/modules/userProfile.js`)
   - 5.5 突襲防護 (`src/modules/raidProtection.js`)
   - 5.6 提及守衛 (`src/modules/mentionGuard.js`)
6. [指令](#6-指令)
   - 6.1 設定 (`src/commands/configuration.js`)
   - 6.2 申訴 (`src/commands/appeals.js`)
   - 6.3 設定檔 (`src/commands/profiles.js`)
   - 6.4 突襲 (`src/commands/raid.js`)
   - 6.5 除錯 (`src/commands/debug.js`)
   - 6.6 說明 (`src/commands/help.js`)
   - 6.7 語言 (`src/commands/language.js`)
7. [公用工具](#7-公用工具)
   - 7.1 CLOG (`src/utils/clog.js`)
   - 7.2 遙測佇列 (`src/utils/telemetryQueue.js`)
   - 7.3 查詢快取 (`src/utils/queryCache.js`)
   - 7.4 回覆輔助函式 (`src/utils/reply.js`)
   - 7.5 設定快照 (`src/utils/configSnapshot.js`)
8. [通訊流程](#8-通訊流程)
9. [執行應用程式](#9-執行應用程式)

---

## 1. 專案結構

```
EXIA/
├── .github/
│   ├── workflows/
│   │   └── docker-image.yml          # GitHub Actions：Docker 建置 + 推送至 ghcr.io
│   └── dependabot.yml                # 每週 npm 與 Docker 依賴套件更新
├── data/                             # SQLite 資料庫目錄 (gitignored)
├── scripts/
│   └── bump-version.js               # 版本升級腳本
├── src/
│   ├── index.js                      # 進入點：用戶端初始化、指令註冊、自動重新整理
│   ├── commands/
│   │   ├── appeals.js                # /actions 指令建構器 (appeal、rejoin、ban、refresh)
│   │   ├── routes.test.js            # Vitest 守衛：每個指令/子指令都有處理函式
│   │   ├── configuration.js          # /config 指令建構器 (modules、thresholds、regex 等)
│   │   ├── debug.js                  # /debug 指令建構器
│   │   ├── help.js                   # /help 指令建構器
│   │   ├── index.js                  # 斜線指令註冊表 (單一可信來源)
│   │   ├── language.js               # /language 指令建構器 + 處理函式
│   │   ├── language.test.js          # /language 選項的 Vitest 測試套件
│   │   ├── profiles.js               # /profiles 指令建構器 (list、create、apply 等)
│   │   └── raid.js                   # /raid 指令建構器 (stage、status)
│   ├── config/
│   │   └── config.js                 # dotenv-flow 載入器、環境變數驗證、匯出項目
│   ├── core/
│   │   ├── database.js               # SQLite 初始化、9 個資料表、遷移、Standard 設定檔
│   │   ├── locale.js                 # i18n: t(), localizations(), getAvailableLanguages(),
│   │   │                             #   getGuildLanguage(), resolveInteractionLang()
│   │   ├── locale.test.js            # 語系的 Vitest 測試套件
│   │   ├── pressureEngine.js         # 記憶體中的壓力分數、衰減、mutex、fast-track
│   │   └── pressureEngine.test.js    # 壓力引擎的 Vitest 測試套件
│   ├── events/
│   │   ├── guildMemberAdd.js         # 加入伺服器時的使用者設定檔稽核 + 遙測入列
│   │   ├── interactionCreate.js      # 薄型路由器：指令分派對照表 + 自動完成
│   │   ├── messageCreate.js          # 完整的訊息管線：模組、倍率、制裁
│   │   └── modalSubmit.js            # 正規表示式建立/編輯模態框處理
│   ├── handlers/
│   │   ├── actions.js                # /actions 處理函式 (appeal、rejoin、ban、refresh)
│   │   ├── autocomplete.js           # 設定檔與正規表示式識別碼的自動完成
│   │   ├── config/
│   │   │   ├── branding.js           # branding avatar / banner / reset
│   │   │   ├── channels.js           # honeypot set / logchannel set
│   │   │   ├── index.js              # /config 分派器 (group:subcommand → 處理函式)
│   │   │   ├── modules.js            # modules toggle / weight / critical
│   │   │   ├── regex.js              # regex create / list / edit / delete
│   │   │   ├── thresholds.js         # thresholds assign
│   │   │   ├── view.js               # /config view 嵌入訊息建構器
│   │   │   └── whitelist.js          # mention-whitelist user / role / list
│   │   ├── debug.js                  # /debug 處理函式
│   │   ├── help.js                   # /help 處理函式
│   │   ├── profiles.js               # /profiles 處理函式 (list、current、create、apply、export,
│   │   │                             #   import、remove)
│   │   └── raid.js                   # /raid 處理函式 (stage、status)
│   ├── locales/
│   │   ├── en.json                   # 英文語系字串
│   │   ├── ja.json                   # 日文語系字串
│   │   ├── zh-tw.json                # 繁體中文（台灣）語系字串
│   │   └── zh-cn.json                # 簡體中文（中國）語系字串
│   ├── modules/
│   │   ├── honeypotTrap.js           # 對受限頻道訊息套用 fast-track 處罰 (timeout/kick/ban)
│   │   ├── honeypotTrap.test.js      # 蜜罐陷阱的 Vitest 測試套件
│   │   ├── mentionGuard.js           # @everyone/@here/@role 偵測 + 動態倍率
│   │   ├── mentionGuard.test.js      # 提及守衛的 Vitest 測試套件
│   │   ├── raidProtection.js         # 三階段突襲升級、權限備份/還原
│   │   ├── raidProtection.test.js    # 突襲防護的 Vitest 測試套件
│   │   ├── regexSandbox.js           # 具逾時機制的 Worker 執行緒正規表示式評估
│   │   ├── regexSandbox.test.js      # 正規表示式沙盒的 Vitest 測試套件
│   │   ├── regexWorker.js            # Worker 執行緒：接收 {pattern, content}，傳回 {matched}
│   │   ├── regexWorker.test.js       # 正規表示式 Worker 的 Vitest 測試套件
│   │   ├── userProfile.js            # 帳號年齡/頭像稽核 → {multiplier, reasons}
│   │   ├── userProfile.test.js       # 使用者設定檔的 Vitest 測試套件
│   │   ├── velocityBucket.js         # 權杖桶速率限制 + 多頻道偵測
│   │   └── velocityBucket.test.js    # 速率權杖桶的 Vitest 測試套件
│   └── utils/
│       ├── clog.js                   # 帶時間戳記的彩色主控台記錄公用工具
│       ├── configSnapshot.js         # 設定檔資料表的 snapshotConfig / restoreConfig
│       ├── queryCache.js             # 具 TTL 的查詢快取與 LRU 淘汰機制
│       ├── queryCache.test.js        # 查詢快取的 Vitest 測試套件
│       ├── reply.js                  # replyEphemeral / replyUnknownSubcommand 輔助函式
│       ├── telemetryQueue.js         # 批次嵌入訊息記錄佇列 + 刷新器
│       └── telemetryQueue.test.js    # 遙測佇列的 Vitest 測試套件
├── .dockerignore                     # Docker 建置排除模式
├── .env.example                      # 必需的環境變數範本
├── .gitignore                        # Git 排除模式
├── .prettierignore                   # Prettier 排除模式
├── .prettierrc.json                  # Prettier 設定
├── CHANGELOG.ja.md                   # 日文更新日誌
├── CHANGELOG.md                      # 版本更新日誌
├── CHANGELOG.zh-tw.md                # 繁體中文（台灣）更新日誌
├── CHANGELOG.zh-cn.md                # 簡體中文（中國）更新日誌
├── docker-compose.yml                # 單一服務 compose (含命名磁碟區)
├── Dockerfile                        # 多階段 Docker 建置 (build → final slim)
├── DOCUMENTATION.ja.md               # 日文文件
├── DOCUMENTATION.md                  # 本檔案
├── DOCUMENTATION.zh-tw.md            # 繁體中文（台灣）文件
├── DOCUMENTATION.zh-cn.md            # 簡體中文（中國）文件
├── entrypoint.sh                     # 容器進入點：建立 /app/data，執行 CMD
├── eslint.config.js                  # ESLint flat 設定
├── LICENSE                           # MIT 授權條款
├── package.json                      # 專案清單、指令碼、依賴套件
├── pnpm-lock.yaml                    # 依賴鎖定檔
├── pnpm-workspace.yaml               # Pnpm 設定：覆寫項目、允許的建置指令碼
├── README.ja.md                      # 日文使用者導覽
├── README.md                         # 面向使用者的介紹與部署指南
├── README.zh-tw.md                   # 繁體中文（台灣）使用者導覽
└── README.zh-cn.md                   # 簡體中文（中國）使用者導覽
```

---

## 2. 環境與建置工具鏈

### 執行階段

- **Node.js:** 26 (LTS)
- **套件管理工具:** pnpm 11.22 (透過 `corepack`)
- **模組系統:** ESM (package.json 中的 `"type": "module"`)

### 依賴套件

| 套件             | 版本     | 用途                          |
| ---------------- | -------- | ----------------------------- |
| `discord.js`     | ^14.27.0 | Discord API 用戶端 + 互動框架 |
| `better-sqlite3` | ^12.11.1 | 同步 SQLite3 綁定 (WAL 模式)  |
| `dotenv-flow`    | ^4.1.0   | `.env` 載入，支援依環境覆寫   |

### 開發依賴套件

| 套件              | 用途                   |
| ----------------- | ---------------------- |
| `eslint` ^10.7.0  | 程式碼檢查 (flat 設定) |
| `prettier` ^3.9.5 | 程式碼格式化           |
| `vitest` ^4.1.11  | 測試執行器             |
| `globals` ^17.7.0 | ESLint 全域變數        |

### 腳本

| 指令                  | 說明                                                            |
| --------------------- | --------------------------------------------------------------- |
| `pnpm start`          | `node src/index.js` — 正式環境啟動                              |
| `pnpm dev`            | `node --watch src/index.js` — 熱重載開發                        |
| `pnpm debug`          | `node --watch src/index.js --debug` — 帶 --debug 旗標的開發模式 |
| `pnpm lint`           | `prettier --check . && eslint .` — 格式檢查 + 程式碼檢查        |
| `pnpm prettier-write` | `prettier --write .` — 自動格式化                               |
| `pnpm test`           | `vitest` — 執行測試套件                                         |
| `pnpm test:watch`     | `vitest --watch` — 監看模式                                     |

### CI/CD (GitHub Actions)

工作流程：`.github/workflows/docker-image.yml`

- **觸發條件：** 推送至 `master`、推送 release 標籤 (`vX.Y.Z`)，或向 `master` 提交 PR
- **測試** (每次觸發皆執行)：安裝、執行程式碼檢查，並執行測試套件
- **建置 + 推送** (僅限 release 標籤，且在測試通過後)：驗證標籤與 `package.json` 的 `version` 一致，且指向版本升級提交 (`vX.Y.Z`)，接著簽出程式碼、設定 Docker Buildx、登入 GHCR、透過 `docker/metadata-action` 擷取中繼資料，並建置及推送 `ghcr.io/surrealarts/exia:latest`，以及版本 (`X.Y.Z`) 與 `X.Y` 標籤
- 快取：供圖層使用的 GitHub Actions 快取 (type=gha)

### Dependabot

`.github/dependabot.yml` 排程每週一 09:00 UTC 更新以下項目：

- **npm** 生態系 (根目錄) — 正式環境與開發依賴套件分別分組，僅 minor/patch 更新
- **docker** 生態系 (根目錄)

### 依賴套件覆寫設定 (`pnpm-workspace.yaml`)

pnpm 11 從 `pnpm-workspace.yaml` 讀取設定 (package.json 的 `pnpm` 欄位不再被讀取)：

- `overrides.undici: ^6.28.0` — 強制使用已修補的 undici 版本供 `@discordjs/rest` 使用 (Dependabot 安全公告)
- `overrides.vite: ^8.2.1` — 強制使用會拉入 `postcss >= 8.5.23` 的 vite 版本 (Dependabot 安全公告)
- `allowBuilds.better-sqlite3: true` — 允許 better-sqlite3 的原生建置指令碼 (此為必要設定，否則 `pnpm run` 會以 `ERR_PNPM_IGNORED_BUILDS` 錯誤結束)
- `minimumReleaseAgeExclude` (`vitest`、`@vitest/*`) — 從 pnpm 11.22 內建的 24 小時 `minimumReleaseAge` 供應鏈閘門中豁免僅供開發使用的測試工具鏈，否則 vitest 發布後不久就會導致鎖定檔驗證失敗

---

## 3. 核心引擎

### 3.1 資料庫 (`src/core/database.js`)

以啟用外鍵的方式，在 **WAL 模式**下初始化 **better-sqlite3** 連線。資料庫檔案為 `data/exia.db`。

#### 初始化流程

1. 在啟動時由 `src/index.js` 呼叫 `initDatabase()`
2. 確保 `data/` 目錄存在 (遞迴 `mkdirSync`)
3. 在 `data/exia.db` 開啟資料庫
4. 設定 `PRAGMA journal_mode = WAL` 與 `PRAGMA foreign_keys = ON`
5. 呼叫 `createTables()` — 若不存在則建立 9 個資料表
6. 呼叫 `runMigrations()` — 套用增量式結構遷移

#### 資料表

| 資料表                   | 主鍵                                                                                                                                              | 說明                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GuildConfiguration**   | `guild_id TEXT`                                                                                                                                   | 每個伺服器專屬的設定：log_channel_id、appeal_link、rejoin_link、honeypot_channel_id、honeypot_action (TEXT，預設為 'ban')、honeypot_timeout_seconds (INTEGER，預設為 600)、active_profile、時間戳記 |
| **ModuleWeights**        | `(guild_id, module_name)`                                                                                                                         | 模組開關：weight (INT)、is_critical (BOOL)、is_enabled (BOOL)                                                                                                                                       |
| **ThresholdActions**     | `(guild_id, pressure_tier)`                                                                                                                       | 壓力 → 動作對應：action (TEXT)、message_delete_seconds (INT)、pressure (INT)                                                                                                                        |
| **RegexRules**           | `(guild_id, rule_identifier)`                                                                                                                     | 自訂正規表示式模式：pattern (TEXT)、threat_weight (INT)、is_critical (BOOL)                                                                                                                         |
| **ConfigProfiles**       | `(guild_id, profile_name)`                                                                                                                        | 具名設定快照：profile_data (JSON TEXT)、is_locked (BOOL)                                                                                                                                            |
| **RaidState**            | `guild_id TEXT`                                                                                                                                   | 目前處於使用中的突襲階段、權限備份 JSON 資料區塊、started_at                                                                                                                                        |
| **MentionUserWhitelist** | `(guild_id, user_id)`                                                                                                                             | 豁免於提及守衛角色 ping 標記的使用者 (可 ping 任何角色)                                                                                                                                             |
| **MentionRoleWhitelist** | `(guild_id, role_id)`                                                                                                                             | 任何人皆可提及且不會觸發提及守衛標記的角色                                                                                                                                                          |
| **Indexes**              | `idx_module_weights_guild`, `idx_threshold_tier`, `idx_regex_rules_guild`, `idx_mention_user_whitelist_guild`, `idx_mention_role_whitelist_guild` | 效能索引                                                                                                                                                                                            |

新增的資料表會在啟動時透過 `CREATE TABLE IF NOT EXISTS` 自動建立，因此既有資料庫無需手動遷移即可取得這些資料表 (新增欄位則透過 `runMigrations()` 處理)。

#### 資料庫遷移 (`runMigrations()`)

在每次啟動時執行。在變更前會檢查 `PRAGMA table_info` 以確認欄位是否存在：

- **v1:** 為 `GuildConfiguration` 新增 `active_profile` 欄位 (預設為 `'Standard'`)
- **v2:** 為 `ThresholdActions` 新增 `pressure` 欄位 (預設為 `25`)
- **v3:** 遷移既有的 `ConfigProfiles`，條件為 `profile_name = 'Standard'`：
  - 規範化 `modules[].name` → `module_name`、`modules[].critical` → `is_critical`、`modules[].enabled` → `is_enabled`
  - 規範化 `thresholds[].tier` → `pressure_tier`、`thresholds[].deleteSec` → `message_delete_seconds`
  - 若不存在，則新增 "Anti-invites" 正規表示式規則
  - 移除舊版的 `guildConfig` 鍵

#### Standard 設定檔

`ensureStandardProfile(guildId)` — 若伺服器尚無設定檔，則為該伺服器建立一個鎖定的 Standard 設定檔：

- **5 個模組：** user_profile (15)、velocity (10)、honeypot (0, critical)、regex (10)、mention_guard (10)
- **4 個閾值：** T1 warn 25p、T2 mute 50p、T3 kick 75p、T4 ban 100p
- **1 條正規表示式規則：** Anti-invites — 符合 Discord 邀請 URL，權重為 50
- 設定檔已鎖定 (`is_locked = 1`) — 無法移除

`applyStandardProfile(guildId)` — 將 Standard 設定檔資料寫入正在使用的設定資料表 (GuildConfiguration、ModuleWeights、ThresholdActions、RegexRules)。當伺服器尚無設定時，會在該伺服器的第一則訊息時被呼叫。執行時包覆於交易內。

#### 輔助函式

`getDatabase()` — 傳回單例的 db 實例。若尚未先呼叫 `initDatabase()`，會拋出錯誤。

### 3.2 壓力引擎 (`src/core/pressureEngine.js`)

記憶體中的壓力追蹤，並依伺服器/使用者隔離。分數不會寫入資料庫 — 純粹在記憶體中處理，以提升效能。

#### 關鍵常數

| 常數                         | 值                      | 說明                   |
| ---------------------------- | ----------------------- | ---------------------- |
| `PRESSURE_DECAY_INTERVAL_MS` | 60,000 (60 秒)          | 衰減週期間隔           |
| `PRESSURE_DECAY_AMOUNT`      | 5                       | 每個週期移除的壓力點數 |
| `FAST_TRACK_PRESSURE`        | 9999                    | 關鍵模組的即時最大壓力 |
| `MAX_PRESSURE`               | 9999                    | 絕對上限               |
| `DEFAULT_THRESHOLDS`         | 4 個階段 (25/50/75/100) | 資料庫無閾值時的備援值 |

#### 資料結構

```js
// pressureScores: Map<"guildId:userId", { pressure: number, lastUpdated: number }>
const pressureScores = new Map();

// processingMutex: Set<userId> — 防止對同一使用者同時進行多項制裁
const processingMutex = new Set();
```

#### `applyPressure(guildId, userId, weight, isCritical, thresholds)`

1. **Fast-track：** 若 `isCritical === true`，將壓力設定為 9999，並傳回 `{ action: "ban", tier: 4 }`
2. **Mutex 檢查：** 若使用者目前正在遭受制裁，壓力仍會累積，但 `action` 與 `tier` 會以 `null` 傳回 (不會遞迴制裁)
3. **一般流程：** 將權重加至既有項目，或建立新項目。以 MAX_PRESSURE 為上限。
4. **閾值評估：** 呼叫 `getHighestThreshold(totalPressure, thresholds)` — 依序迭代各閾值，傳回符合 `pressure >= threshold.pressure` 的最高階段
5. 傳回 `{ totalPressure, action, tier }` — 若未達任一閾值，action 為 null

#### 衰減系統

`startDecayTimer()` — 60 秒間隔：

1. 迭代所有壓力分數
2. 對每個項目，計算自上次更新以來經過的時間
3. 套用 `(elapsed / 60s) * 5` 的衰減
4. 移除已降至 0 的項目
5. 間隔計時器已 unref (不會讓處理程序保持存活)

#### Mutex

| 函式                   | 說明                                        |
| ---------------------- | ------------------------------------------- |
| `acquireMutex(userId)` | 若成功取得傳回 true，若已被持有則傳回 false |
| `releaseMutex(userId)` | 釋放 mutex                                  |
| `isMutexed(userId)`    | 不取得 mutex 的情況下進行檢查               |

#### 查詢輔助函式

| 函式                                    | 說明                                                           |
| --------------------------------------- | -------------------------------------------------------------- |
| `getThresholdAction(db, guildId, tier)` | 依階段查詢資料庫的閾值動作，並備援至預設值                     |
| `getPressure(guildId, userId)`          | 傳回目前壓力 (或 0)                                            |
| `getAllPressureScores()`                | 傳回 `[{ guildId, userId, pressure, lastUpdated }]` 供除錯使用 |
| `resetPressureState()`                  | 清除所有狀態，停止衰減計時器 (供測試使用)                      |

### 3.3 語系 (`src/core/locale.js`)

提供每個伺服器專屬語言支援的 i18n 系統。語系檔案以 JSON 鍵值對照表的形式存放在 `src/locales/`。

#### 主要匯出項目

| 匯出項目                    | 說明                                                 |
| --------------------------- | ---------------------------------------------------- |
| `t(lang, key, vars?)`       | 以指定語言翻譯對應的鍵，可選擇插入變數               |
| `getGuildLanguage(db, id)`  | 取得伺服器已設定的語言 (預設為 `"en"`)               |
| `resolveInteractionLang()`  | 從互動中解析語言 (伺服器設定或使用者語系)            |
| `localizations(key, vars?)` | 從所有語系檔案建立 Discord 的 `*_localizations` 物件 |
| `getAvailableLanguages()`   | 列出有語系檔案的語言，並提供 /language 使用的名稱    |

#### 翻譯

```js
t("ja", "telemetry.flag.refresh", {
  user: "<@123>",
  userId: "123",
  reasons: "spam",
  multiplier: 2.0,
});
```

- 若缺少翻譯，則備援至鍵本身
- 以提供的變數取代 `{{var}}` 佔位符
- 支援的語系：`en` (英文)、`ja` (日文)、`zh-tw` (繁體中文，台灣)、`zh-cn` (簡體中文，中國)
- 新增語系只需在 `src/locales/` 放入 JSON 檔案，指令建構器會透過 `localizations()` 自動載入
- 啟動時會記錄缺少的鍵、不在 en.json 中的鍵、空值與不支援的檔案名稱
- /language 最多只顯示 25 個語系 (Discord 的上限)。英文永遠排在第一，其餘依代碼排序。超出的語系檔案會從此順序的末端捨棄，並在日誌中記錄錯誤，指令註冊仍可正常運作

### 3.4 設定 (`src/config/config.js`)

從專案根目錄透過 `dotenv-flow` 載入 `.env`。匯出項目：

| 匯出項目      | 來源            | 說明                                   |
| ------------- | --------------- | -------------------------------------- |
| `clientid`    | `CLIENT_ID`     | Discord 應用程式用戶端 ID              |
| `token`       | `TOKEN`         | Discord 機器人權杖 (token)             |
| `version`     | `VERSION`       | 機器人版本字串                         |
| `logWithTime` | `LOG_WITH_TIME` | 是否記錄時間戳記的布林值 (預設為 true) |
| `logTimezone` | `LOG_TIMEZONE`  | 記錄時間戳記的 IANA 時區 (預設為 UTC)  |

`validateConfig()` 會在匯入時執行 — 若缺少 `CLIENT_ID` 或 `TOKEN`，會以代碼 1 結束；若缺少 `VERSION`，會顯示警告。

---

## 4. 事件

### 4.1 訊息建立 (`src/events/messageCreate.js`)

主要的訊息處理管線。會在每一則伺服器訊息時觸發 (不含機器人訊息與私訊)。

#### 管線流程

```
messageCreate
  ↓
1. 資料庫啟動引導 (若無伺服器設定則套用 applyStandardProfile)
  ↓
2. 蜜罐檢查 → 若觸發則 fast-track
  ↓
3. user_profile 稽核 (auditAndTrackProfile) → 倍率 + 標記狀態
   ↓
4. 提及守衛檢查 (除 fast-track 外) → @everyone/@here/@role 偵測、查詢白名單、動態倍率
   ↓
5. 速率檢查 (除 fast-track 外) → 權杖消耗、多頻道偵測
   ↓
6. 正規表示式評估 (除 fast-track 或僅貼圖外) → 每條規則使用一個 Worker 執行緒
   ↓
7. 設定檔原因收集 → 追加至 flagReasons
  ↓
8. 若任一模組觸發動作，則執行制裁
  ↓
9. 將所有標記原因送入遙測佇列
```

#### **1. 啟動引導**

以伺服器 ID 查詢 `GuildConfiguration`。若不存在任何資料列，則呼叫 `applyStandardProfile(guildId)`，將 Standard 設定檔寫入正在使用的資料表。接著載入模組權重對照表，並篩除已停用的模組。

#### **2. 蜜罐檢查**

呼叫 `checkHoneypot(message, db)` (參見 §5.3)。若已觸發且不在白名單中，則呼叫 `applyPressure(..., isCritical=true)` 進行 fast-track 制裁，並套用已設定的蜜罐動作 (`timeout`、`kick` 或 `ban`，預設為 `ban`)。記錄原因：`"在受限頻道中傳送了訊息"`。

#### **3. 使用者設定檔稽核**

呼叫 `auditAndTrackProfile(member, lang, guildId)` (參見 §5.4)。若 user_profile 模組已啟用，傳回的倍率會套用至速率與正規表示式權重。若已停用，倍率為 1.0。旗標 `state` (`new`/`active`/`cleared`/`none`) 決定是否 (重新) 回報標記原因 — 像是未設定頭像這類持續存在的條件只會標記一次，不會在每一則訊息上重複標記。

#### **4. 提及守衛檢查**

呼叫 `checkMentionGuard(message, lang, whitelists)` (參見 §5.6)，其中 `whitelists` 會透過 `cachedAll` 從 `MentionUserWhitelist`/`MentionRoleWhitelist` 資料表載入。若訊息包含 @everyone、@here 或角色提及，且使用者不具備管理訊息權限，同時也不在白名單中：

- 權重 = `module_weight × mention_multiplier` (mention_multiplier：首次違規為 3.0x，每次重複 +1.0x，上限 5.0x)
- `mention_multiplier` 會依每則正常訊息按 `cleanStreak × 0.1` 衰減
- 呼叫 `applyPressure` 並傳入有效權重
- 設定檔倍率不會與提及倍率複合 (兩者為獨立軸線)

#### **5. 速率檢查**

呼叫 `consumeToken(guildId, userId, channelId)` (參見 §5.1)。若超過限制：

- 多頻道：壓力 = 30 (與模組權重無關)
- 權杖耗盡：壓力 = 模組權重 (若無模組則為 5)
- 兩種情況皆然：權重先乘以倍率，接著呼叫 `applyPressure`

#### **6. 正規表示式評估**

迭代該伺服器資料庫中的所有正規表示式規則。針對每條規則，透過 Worker 執行緒呼叫 `evaluateRegex(pattern, content)` (參見 §5.2)。若符合：

- 權重 = `rule.threat_weight * multiplier`
- 以該權重呼叫 `applyPressure`
- 在第一次符合時中斷

#### **7. 設定檔原因**

所有設定檔原因 (例如「帳號太新」、「未設定頭像」) 都會追加至 flagReasons。

#### **8. 制裁執行** (`executeSanction`)

當 `highestAction.action` 不為 null 時呼叫：

1. 檢查 `member.moderatable` — 若為 false 則中止 (角色階層使該動作無法執行)
2. 從 ThresholdActions 查詢該階段的 `message_delete_seconds`
3. 取得 mutex — 若已被持有則跳過 (另一項制裁已在進行中)
4. **刪除觸發的訊息**
5. 在執行動作前，先傳送包含原因文字的私訊給使用者：
   - **warn:** 以私訊傳送警告文字，並在頻道中傳送限時通知
   - **mute:** 以私訊傳送原因 + 固定 10 分鐘期間，套用 10 分鐘逾時處罰，並傳送限時通知
   - **timeout:** 以私訊傳送原因 + 已設定的蜜罐期間，套用該逾時處罰
   - **kick:** 以私訊傳送原因 + 重新加入連結，踢出成員
   - **ban:** 以私訊傳送原因 + 申訴聯絡資訊，以 `deleteMessageSeconds` (限制在 0–604800 之間) 封鎖成員
   - 若無法傳送私訊，`timeout`、`kick` 與 `ban` 動作會改在頻道中張貼備援通知
6. 將動作遙測資料送入佇列
7. 在 `finally` 區塊中釋放 mutex

#### `sendTimedNotice(message, text, deleteSeconds)`

傳送一則通知至頻道，並在 N 秒後自動刪除。

#### `safeExecute(fn)`

將任何 Discord API 呼叫包覆於 try/catch 中 — 失敗時傳回 null (避免 API 錯誤導致程式當機)。

### 4.2 互動建立 (`src/events/interactionCreate.js`)

薄型路由器。它會記錄呼叫情形、處理自動完成，接著將斜線指令分派至 `src/handlers/`。指令本體位於各自的模組中 — `/config` 子指令在 `configRoutes` 中以 `<group>:<subcommand>` 為鍵，任何未對應的指令都會收到暫存的 `reply.unknownCommand` 回覆。

#### 路由表

| 互動          | 處理函式                |
| ------------- | ----------------------- |
| 自動完成      | `handleAutocomplete`    |
| `/config *`   | `handleConfigCommand`   |
| `/actions *`  | `handleActionsCommand`  |
| `/language`   | `handleLanguageCommand` |
| `/profiles *` | `handleProfilesCommand` |
| `/raid *`     | `handleRaidCommand`     |
| `/debug`      | `handleDebugCommand`    |
| `/help`       | `handleHelpCommand`     |

#### 自動完成 (`handleAutocomplete`)

- **profiles (apply/remove)：** 依伺服器 ID 與名稱部分符合查詢 `ConfigProfiles`
- **config regex (edit/delete)：** 依伺服器 ID 與識別碼部分符合查詢 `RegexRules`

#### 設定指令 (`handleConfigCommand`)

透過 `src/handlers/config/index.js` 中的 `configRoutes` 分派；每個子指令都有專屬模組 (指令建構器請參見 §6.1)：

| 子指令                   | 說明                                                                |
| ------------------------ | ------------------------------------------------------------------- |
| `modules toggle`         | 啟用/停用模組 (upsert 至 ModuleWeights)                             |
| `modules weight`         | 設定模組權重 (upsert)                                               |
| `modules critical`       | 切換 critical 旗標                                                  |
| `thresholds assign`      | 設定壓力階段 → 動作對應                                             |
| `regex create`           | 開啟用於建立新規則的模態框                                          |
| `regex list`             | 以純文字列出所有規則                                                |
| `regex edit`             | 開啟預填規則資料的模態框                                            |
| `regex delete`           | 依識別碼刪除規則                                                    |
| `honeypot set`           | 設定蜜罐頻道                                                        |
| `honeypot action`        | 設定觸發時套用的處罰 (`timeout`、`kick` 或 `ban`)                   |
| `honeypot duration`      | 以分鐘為單位設定逾時期間 (1–40320，以秒為單位儲存)                  |
| `logchannel set`         | 設定遙測記錄頻道                                                    |
| `mention-whitelist user` | 將使用者加入/移出提及白名單 (該使用者可 ping 任何角色)              |
| `mention-whitelist role` | 將角色加入/移出提及白名單 (任何人皆可 ping 該角色)                  |
| `mention-whitelist list` | 列出白名單中的使用者與角色                                          |
| `branding avatar`        | 從附件設定機器人的伺服器專屬頭像 (PNG/JPG/GIF，≤ 8 MB)              |
| `branding banner`        | 從附件設定機器人的伺服器專屬橫幅 (PNG/JPG/GIF，≤ 8 MB)              |
| `branding reset`         | 清除一張或兩張伺服器專屬圖片，並備援至全域圖片                      |
| `view`                   | 完整嵌入訊息：一般設定、模組狀態、閾值、正規表示式、壓力→動作對應表 |

`/config view` 嵌入訊息：

- 顯示設定檔名稱、記錄頻道、申訴/重新加入連結、蜜罐頻道
- 在頻道行下方顯示已設定的蜜罐動作，例如 `Honeypot action: Timeout (10 min)` 或 `Honeypot action: Ban`
- 模組欄位：每個模組 3 欄 (emoji+名稱、權重、critical)
  - `regex` 以規則權重的最小~最大範圍顯示權重
  - `user_profile` 以「倍率」欄位顯示數值與階段細目
  - `mention_guard` 以有效壓力範圍 (權重 × 3.0~5.0) 作為權重顯示
- 閾值表，包含階段、壓力、動作、刪除秒數
- 正規表示式規則清單 (模式截斷至 50 字元)
- 壓力 → 動作對應表，顯示每個階段的範圍
- 提及白名單欄位：列出白名單中的使用者與角色
- 伺服器頭像/橫幅行會顯示 `Set` 或 `Not set`，並即時從伺服器成員物件讀取

品牌設定變更會呼叫 `PATCH /guilds/{id}/members/@me` (`guild.members.editMe`)，且
每個伺服器每 5 分鐘只能變更一次，受到速率限制。本機不會儲存任何資料：目前的
頭像與橫幅會從快取的伺服器成員物件讀取，而重設時會傳送 `null`，使 Discord
備援至機器人的全域圖片。`image/webp` 與 `image/avif` 會被拒絕；僅接受 PNG、
JPG 與 GIF。Discord 傳回的 429 會附上以分鐘為單位的 `retry_after` 一併回報。

#### 動作指令 (`handleActionsCommand`)

| 子指令    | 說明                                                                       |
| --------- | -------------------------------------------------------------------------- |
| `appeal`  | 設定申訴聯絡資訊 (顯示於封鎖私訊中)                                        |
| `rejoin`  | 設定重新加入邀請連結 (顯示於踢出私訊中)                                    |
| `ban`     | 手動封鎖，可選擇刪除過往訊息 (權限檢查：BanMembers)                        |
| `refresh` | 以 `auditAndTrackProfile` 掃描所有快取的伺服器成員，將有標記的結果送入佇列 |

`refresh` 處理函式會延遲回覆 (可能需要一些時間)，迭代 `interaction.guild.members.cache`，對每位非機器人成員呼叫 `auditAndTrackProfile`，並將標記遙測資料送入佇列 — `state === "new"` 的項目會回報標記原因，`state === "cleared"` 的項目則會透過清除標記回覆，回報已解決的 (先前) 原因。

#### 設定檔指令 (`handleProfilesCommand`)

| 子指令    | 說明                                                           |
| --------- | -------------------------------------------------------------- |
| `list`    | 列出所有設定檔的嵌入訊息，現用設定檔標示 📌，鎖定設定檔標示 🔒 |
| `current` | 純文字：現用設定檔名稱                                         |
| `create`  | 將目前設定快照儲存為新的設定檔                                 |
| `apply`   | 套用已儲存的設定檔 (Standard 使用 `applyStandardProfile`)      |
| `export`  | 將目前設定快照編碼為 Base64                                    |
| `import`  | 解碼並預覽已編碼的設定                                         |
| `remove`  | 刪除設定檔 (Standard 等鎖定設定檔無法移除)                     |

#### 突襲指令 (`handleRaidCommand`)

| 子指令   | 說明                                 |
| -------- | ------------------------------------ |
| `stage`  | 透過 `setRaidStage` 設定突襲階段 0–3 |
| `status` | 顯示目前的突襲階段                   |

#### 除錯指令 (`handleDebugCommand`)

完整的系統狀態嵌入訊息：

- 設定檔、突襲階段、成員數、佇列長度、執行時間
- 模組表：名稱、權重/critical/啟用狀態 (regex 顯示權重範圍，user_profile 顯示階段，mention_guard 顯示有效壓力範圍)
- 閾值：階段 → 壓力/動作/刪除秒數
- 正規表示式規則：識別碼、權重、critical
- 目前使用中的壓力分數：使用者提及、壓力、距上次更新的秒數

### 4.3 伺服器成員加入 (`src/events/guildMemberAdd.js`)

在新成員加入伺服器時觸發：

1. 跳過機器人使用者
2. 檢查該伺服器是否已啟用 `user_profile` 模組
3. 若已啟用，呼叫 `auditAndTrackProfile(member, lang, guildId)` — 帶有持續性標記條件 (帳號太新、未設定頭像) 加入的成員只會被標記一次 (state 為 `new`)，而先前已追蹤的成員若帶著已解決的條件加入，則會產生 `cleared` 遙測項目
4. 若 state 為 `new` (或 `cleared`)，將對應的標記遙測項目送入佇列

### 4.4 模態框提交 (`src/events/modalSubmit.js`)

處理正規表示式模態框的提交。

#### 建立模態框 (`customId: "regex_create_modal"`)

欄位：`rule_identifier` (短文字)、`pattern` (段落)、`threat_weight` (短文字，選填)

1. 驗證識別碼與模式皆已提供
2. 以 `new RegExp(pattern)` 測試模式 — 無效的正規表示式會被拒絕
3. Upsert 至 RegexRules (衝突時插入或更新)

#### 編輯模態框 (`customId: "regex_edit_modal_<identifier>"`)

欄位：`pattern` (段落，已預填)、`threat_weight` (短文字，已預填)、`is_critical` (短文字："yes"/"no"，已預填)

1. 從 customId 後綴擷取識別碼
2. 驗證模式已提供且為有效的正規表示式
3. 更新既有規則 (pattern、threat_weight、is_critical)

---

## 5. 模組

### 5.1 速率權杖桶 (`src/modules/velocityBucket.js`)

權杖桶速率限制。每位使用者 (每個伺服器) 都有一個權杖桶。權杖以每秒 1 個的速度補充，上限容量為 20。

#### 常數

| 常數                         | 值    | 說明                     |
| ---------------------------- | ----- | ------------------------ |
| `DEFAULT_BUCKET_CAPACITY`    | 20    | 每個權杖桶的最大權杖數   |
| `DEFAULT_REFILL_RATE`        | 1     | 每個補充週期新增的權杖數 |
| `DEFAULT_REFILL_INTERVAL_MS` | 1000  | 補充週期間隔             |
| `TOKEN_COST_PER_ACTION`      | 1     | 每則訊息消耗的權杖數     |
| `EXCEED_PRESSURE`            | 5     | 權杖桶耗盡時套用的壓力   |
| `MULTI_CHANNEL_PRESSURE`     | 30    | 多頻道快速連發的壓力     |
| `MULTI_CHANNEL_WINDOW_MS`    | 20000 | 多頻道偵測的回溯視窗     |
| `MULTI_CHANNEL_THRESHOLD`    | 3     | 觸發所需的視窗內頻道數   |

#### 資料結構

```js
// buckets: Map<"guildId:userId", { tokens: number, lastRefill: number }>
const buckets = new Map();

// channelActivity: Map<"guild:user", Map<channelId: string, lastSeen: timestamp>>
const channelActivity = new Map();
```

#### `consumeToken(guildId, userId, channelId)`

1. 取得或建立權杖桶 (初始權杖數 = 容量)
2. 依經過時間套用待補充的權杖
3. 追蹤頻道活動 — 計算 20 秒視窗內的活躍頻道數
4. 若有 ≥3 個活躍頻道 → 消耗 1 個權杖，傳回 `{ exceeded: true, pressure: 30, multiChannel: true }` (消耗權杖可避免多頻道觸發與權杖耗盡壓力疊加)
5. 若權杖不足 → 傳回 `{ exceeded: true, pressure: 5, multiChannel: false }`
6. 其餘情況：消耗 1 個權杖，傳回 `{ exceeded: false, pressure: 0, remaining: tokens }`

#### 計時器

`startRefillTimer()` — 1 秒間隔，將所有權杖桶各補充 1 個權杖，並移除已達容量的權杖桶。  
`stopRefillTimer()` — 清除間隔計時器。  
兩個計時器皆已 unref。

#### 測試輔助函式

`resetBucket(guildId, userId)` — 清除該使用者的權杖桶與頻道活動。  
`resetAllBuckets()` — 清除所有狀態，停止計時器 (供測試使用)。

### 5.2 正規表示式沙盒 (`src/modules/regexSandbox.js` + `regexWorker.js`)

在 **Worker 執行緒**內安全地評估訊息內容是否符合正規表示式模式。防止 ReDoS 攻擊與正規表示式漏洞利用。

#### `evaluateRegex(pattern, content, options)`

1. **守衛子句：** 若內容為空，立即傳回 `{ matched: false }` — 不會建立 Worker
2. 從 `regexWorker.js` 建立 Worker，並以 `{ pattern, content }` 作為 `workerData`
3. 設定逾時 (預設為 2000ms) — 若 Worker 未及時回應，則將其終止並傳回 `{ matched: false, error: "Regex evaluation timed out" }`
4. 當 Worker 發出 `message` 時 → 以 `{ matched: result.matched }` 解析完成
5. 當 Worker 發出 `error` 時 → 以 `{ matched: true, fastTrack: true, error: err.message }` 解析完成 (保守作法：將錯誤視為符合)
6. 當 Worker 以非零代碼 `exit` 時 → 以相同方式解析完成

#### Worker (`regexWorker.js`)

接收 `workerData.pattern` 與 `workerData.content`，建立 `new RegExp(pattern, "gi")`，以 `regex.test(content)` 進行測試，並將結果傳回父執行緒。若正規表示式拋出錯誤 (無效模式、災難性回溯)，便會捕捉錯誤並傳回 `{ matched: true, fastTrack: true }`。

### 5.3 蜜罐陷阱 (`src/modules/honeypotTrap.js`)

當非管理員使用者在指定的蜜罐頻道傳送訊息時，觸發 fast-track 制裁。處罰可依每個伺服器設定：`timeout`、`kick` 或 `ban` (預設為 `ban`)。

#### `checkHoneypot(message, db)`

1. 查詢 `GuildConfiguration` 的 `honeypot_channel_id`
2. 若未設定蜜罐 → `{ triggered: false }`
3. 若訊息頻道不是蜜罐頻道 → `{ triggered: false }`
4. 若作者具備 Administrator 權限 → `{ triggered: true, whitelisted: true }` (繞過)
5. 其餘情況 → `{ triggered: true, whitelisted: false }`

呼叫端 (messageCreate.js) 僅會在 `triggered && !whitelisted` 時採取動作，並套用該伺服器已設定的蜜罐動作 (`timeout`、`kick` 或 `ban`，預設為 `ban`)。

### 5.4 使用者設定檔 (`src/modules/userProfile.js`)

稽核伺服器成員的帳號年齡與頭像狀態，以產生壓力倍率與人類可讀的原因，並在記憶體中追蹤標記狀態，使持續存在的條件只會被標記一次。

```js
// profileFlags: Map<"guildId:userId", { reasons: string[], flaggedAt: number }>
const profileFlags = new Map();
```

#### `auditAndTrackProfile(member, lang, guildId)`

傳回 `{ multiplier: number, reasons: string[], state: string }`，其中 state 為下列其中之一：

| 狀態      | 意義                                                                  |
| --------- | --------------------------------------------------------------------- |
| `new`     | 條件存在且先前未被標記 — 由呼叫端回報標記原因                         |
| `active`  | 條件存在且已標記 — 不會重新標記 (處於使用中期間倍率仍會套用)          |
| `cleared` | 先前被標記的使用者條件已解決 — 傳回先前的理由，以供「已清除」回報使用 |
| `none`    | 無條件存在 (或模組已停用)                                             |

檢查兩項條件：

- **帳號年齡：** `createdTimestamp < 7 天` → 原因："帳號太新 (X.X 天 < 7 天)"
- **頭像：** `member.user.avatar === null` → 原因："未設定頭像"

**倍率階段：**

| 條件                             | 倍率 |
| -------------------------------- | ---- |
| 一般 (有頭像，帳號年齡 ≥7 天)    | 1.0x |
| 僅未設定頭像                     | 1.2x |
| 僅帳號太新                       | 1.5x |
| 兩者皆是 (帳號太新 + 未設定頭像) | 2.0x |

若 `user_profile` 模組已啟用，速率與正規表示式權重會乘以該倍率。若已停用 → 倍率強制為 1.0。

#### 記憶體管理

- 對照表上限為 `MAX_PROFILE_FLAG_ENTRIES` — 超出時會淘汰最舊的項目 (依 `flaggedAt`)，並記錄淘汰數量
- `resetProfileFlags()` — 清除所有記憶體中的標記狀態 (供測試使用)

### 5.5 突襲防護 (`src/modules/raidProtection.js`)

具備自動偵測與手動覆寫功能的三階段突襲升級系統。

#### 狀態

突襲狀態會存放在兩個位置：

- **記憶體中：** `Map<guildId, { stage, spikeCount, spikeWindowStart }>` — 供快速存取
- **資料庫：** `RaidState` 資料表 — 在重新啟動後保存階段與權限備份

#### 階段定義

| 階段                 | 效果                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 0 (未使用中)         | 還原所有變更                                                                                                     |
| 1 (慢速模式 30 分鐘) | 備份權限，並對所有文字頻道設定 1800 秒慢速模式                                                                   |
| 2 (慢速模式 2 小時)  | 若從 0 升級而來，則備份權限。並對所有文字頻道設定 7200 秒慢速模式                                                |
| 3 (鎖定)             | 從備份還原，對所有文字頻道停用 @everyone 的 `SEND_MESSAGES`，並建立所有人皆具傳送訊息權限的 `#raid-temp-channel` |

#### `setRaidStage(guild, targetStage, db)`

1. 若目前階段 === 目標階段，則不執行任何動作
2. 呼叫 `executeStageTransition(guild, fromStage, toStage, db)`：
   - **0→1:** backupPermissions + setSlowmode(1800)
   - **0/1→2:** backupPermissions (若從 0 而來) + setSlowmode(7200)
   - **any→3:** restoreFromBackup + disableEveryoneSend + ensureRaidChannel
   - **any→0:** revertAll (restoreFromBackup + clearSlowmode + 刪除臨時頻道 + 刪除 RaidState 資料列)
3. 更新記憶體中的狀態
4. 持久化至資料庫

#### 自動偵測

`startRaidDetection()` — 每 30 秒檢查一次尖峰計數的間隔計時器：

| 階段 | 尖峰閾值          | 升級至 |
| ---- | ----------------- | ------ |
| 0    | 60 秒內 10 次尖峰 | 階段 1 |
| 1    | 60 秒內 20 次尖峰 | 階段 2 |
| 2    | 60 秒內 30 次尖峰 | 階段 3 |

- 尖峰會在每次執行制裁時，由 `messageCreate.js` 呼叫 `recordSpike(guildId)` 記錄
- 當超過閾值時，內部會呼叫 `escalate()` (不檢查權限)
- 無活動經過 60 秒後，視窗會重置

#### `recordSpike(guildId)`

為伺服器增加尖峰計數，若無既有狀態項目則建立新項目。

#### 權限備份/還原

`backupPermissions(guild, db)`：迭代所有文字頻道，擷取每個頻道的權限覆寫項目 (id、type、allow 位元欄位、deny 位元欄位) 與 `rateLimitPerUser`，以 JSON 形式存放在 `RaidState.backup_json`。

`restoreFromBackup(guild, db)`：解析備份 JSON，迭代各頻道，將每個覆寫項目的 `SendMessages` 與 `ViewChannel` 覆寫值重置為 null (繼承)。

#### 輔助函式

| 函式                          | 說明                                                                        |
| ----------------------------- | --------------------------------------------------------------------------- |
| `setSlowmode(guild, seconds)` | 對所有文字頻道設定慢速模式                                                  |
| `clearSlowmode(guild)`        | 將慢速模式重置為 0                                                          |
| `disableEveryoneSend(guild)`  | 對所有文字頻道將 @everyone 的 `SendMessages: false`                         |
| `ensureRaidChannel(guild)`    | 若不存在則建立 `#raid-temp-channel` (所有人皆具 ViewChannel + SendMessages) |
| `revertAll(guild, db)`        | 還原權限、清除慢速模式、刪除臨時頻道、刪除 RaidState 資料列                 |
| `getRaidStage(guildId)`       | 從記憶體傳回目前階段 (預設為 0)                                             |

---

### 5.6 提及守衛 (`src/modules/mentionGuard.js`)

偵測非管理人員使用者傳送的 @everyone、@here 與角色提及。具備管理訊息權限或 Administrator 權限的使用者可豁免。

#### 狀態

```js
// mentionState: Map<"guildId:userId", { multiplier: number, cleanStreak: number }>
const mentionState = new Map();
```

#### `checkMentionGuard(message, lang, whitelists)`

`whitelists` 是從 `MentionUserWhitelist` / `MentionRoleWhitelist` 資料表載入的 `{ userWhitelist?: Set<string>, roleWhitelist?: Set<string> }`：

- `userWhitelist` — 白名單中的使用者可豁免**角色提及**標記 (可 ping 任何角色)。`@everyone`/`@here` 仍會標記他們
- `roleWhitelist` — 白名單中的角色對**所有人**皆可豁免 (任何人皆可 ping 該角色)
- 混合提及 (包含白名單與非白名單角色) 只會標記非白名單角色

1. **權限檢查：** 若使用者具備 `ManageMessages` 或 `Administrator` → 豁免
2. **白名單檢查：** 非白名單的角色提及會被排除在考量之外 (見上)
3. **提及偵測：** 檢查 `message.mentions.everyone`、`message.mentions.here`，以及非白名單的 `message.mentions.roles`
4. **若已觸發** (偵測到提及 + 未獲豁免)：
   - 首次違規：設定 `multiplier = 3.0`
   - 重複違規：`multiplier += 1.0` (上限為 5.0)
   - 傳回 `{ triggered: true, multiplier, reasons }`
5. **若未觸發** 但使用者有作用中的狀態：
   - 增加 `cleanStreak`
   - 衰減 `multiplier -= cleanStreak × 0.1` (下限為 1.0)
   - 當倍率 ≤ 1.0 時移除該項目

#### 倍率行為

| 違規                        | 倍率        | 有效壓力 (權重 10)         |
| --------------------------- | ----------- | -------------------------- |
| 首次提及                    | 3.0x        | 30p                        |
| 第二次提及 (無正常訊息)     | 4.0x        | 40p                        |
| 第三次以上提及 (無正常訊息) | 5.0x (上限) | 50p                        |
| 經過 3 則正常訊息後         | ~2.4x       | 24p (低於 T1 — 不採取動作) |

倍率與 user_profile 倍率係**彼此獨立** — profile_mult 不會與 mention_mult 複合。

#### 常數

| 常數                      | 值  | 說明                                         |
| ------------------------- | --- | -------------------------------------------- |
| `MENTION_BASE_MULTIPLIER` | 3.0 | 首次提及時的起始倍率                         |
| `MAX_MENTION_MULTIPLIER`  | 5.0 | 重複違規者的上限                             |
| `CLEAN_DECAY_PER_MESSAGE` | 0.1 | 每則正常訊息的基本衰減量，依連續正常次數調整 |

---

## 6. 指令

### 6.1 設定 (`src/commands/configuration.js`)

斜線指令建構器：`/config` (需要 Administrator 權限)。

**子指令群組：** `modules`、`thresholds`、`regex`、`honeypot`、`logchannel`、`mention-whitelist`、`branding`
**直接子指令：** `view`

指令結構：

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

模組選項：`user_profile`、`velocity`、`honeypot`、`regex`、`mention_guard`  
階段選項：1 (warn)、2 (mute)、3 (kick)、4 (ban)  
蜜罐動作選項：`timeout`、`kick`、`ban` (預設為 `ban`)  
蜜罐期間：1–40320 分鐘 (以秒為單位儲存；僅由 `timeout` 動作使用)  
品牌重設選項：avatar、banner、both

### 6.2 申訴 (`src/commands/appeals.js`)

斜線指令建構器：`/actions` (需要 BanMembers 權限)。

```
/actions appeal <message>
/actions rejoin <link>
/actions ban <user> [delete_past_hours]
/actions refresh
```

### 6.3 設定檔 (`src/commands/profiles.js`)

斜線指令建構器：`/profiles` (需要 Administrator 權限)。

```
/profiles list
/profiles current
/profiles create <name>
/profiles apply <name>      (自動完成)
/profiles export
/profiles import <encoded>
/profiles remove <name>     (自動完成)
```

### 6.4 突襲 (`src/commands/raid.js`)

斜線指令建構器：`/raid` (需要 Administrator 權限)。

```
/raid stage <0|1|2|3>
/raid status
```

階段選項與說明：

- 0：階段 0 — 未使用中
- 1：階段 1 — 慢速模式 30 分鐘
- 2：階段 2 — 慢速模式 2 小時
- 3：階段 3 — 鎖定

### 6.5 除錯 (`src/commands/debug.js`)

斜線指令建構器：`/debug` (需要 Administrator 權限)。

傳回完整的系統狀態嵌入訊息，顯示模組、閾值、正規表示式規則、目前使用中的壓力分數、突襲狀態、遙測佇列長度、執行時間與成員數，以及機器人的伺服器專屬設定檔 (頭像與橫幅雜湊值，截斷至 8 個字元，或顯示 `Not set`)。

### 6.6 說明 (`src/commands/help.js`)

斜線指令建構器：`/help` (無權限限制)。

顯示包含下列內容的嵌入訊息：

- 機器人版本 (`EXIA v{version}`, discord.js v{djsVersion})
- 全部 7 個斜線指令的摘要與簡短說明
- 連結至英文與日文文件

### 6.7 語言 (`src/commands/language.js`)

斜線指令建構器：`/language` (需要 Administrator 權限)。

```
/language <language>
```

語言選項由語系檔案產生（目前為 `en`、`ja`、`zh-cn`、`zh-tw`，最多 25 個，英文排在最前）。將伺服器的語言偏好持久化至資料庫。後續所有嵌入訊息與遙測資料都會使用所選的語言。

---

## 7. 公用工具

### 7.1 CLOG (`src/utils/clog.js`)

帶彩色輸出與時間戳記的主控台記錄包裝函式。在整個程式碼庫中取代直接呼叫 `console.log`/`console.warn`/`console.error` 的寫法。

#### 使用方式

```js
clog(console.log, "message");
clog(console.warn, "warning: %s", detail);
clog(console.error, "error:", err);
```

#### 行為

- 在訊息前方加上時間戳記：`YYYY-MM-DD HH:mm:ss.SSS [INFO] message`
- 時間戳記遵循 `LOG_TIMEZONE` 環境變數 (預設為 UTC)，若 `LOG_WITH_TIME=false` 則停用
- 顏色編碼：INFO=藍色、WARN=黃色、ERROR=紅色 (ANSI 跳脫碼)
- 所有引數都會轉傳至原始的主控台函式

### 7.2 遙測佇列 (`src/utils/telemetryQueue.js`)

批次嵌入訊息記錄系統。會將項目排入記憶體佇列，並每 5 秒刷新至每個伺服器已設定的記錄頻道。

#### 佇列類別

| 類別      | 內容                                                   |
| --------- | ------------------------------------------------------ |
| `action`  | 已執行的制裁 (warn/mute/kick/ban)                      |
| `flag`    | 使用者標記 (加入/重新整理時的設定檔稽核、自動重新整理) |
| `command` | 指令使用情形 (目前未由任何處理函式送入佇列)            |

#### `startTelemetryFlusher(client)`

啟動每 5 秒一次的間隔計時器，執行下列動作：

1. 查詢所有已設定 `log_channel_id` 的伺服器
2. 對每個伺服器：排空所有佇列，以 `• **CATEGORY** message` 格式編排
3. 以 Discord 嵌入訊息傳送 (標題為 "EXIA Telemetry"，並帶時間戳記)
4. 處理欄位限制：每則訊息最多 25 條項目或 1024 個字元，自動分塊

#### `enqueue(category, message)`

將項目加入指定的佇列。無效的類別會被靜默忽略。

#### `getQueueLength()`

傳回所有佇列中待處理項目的總數 (供 /debug 使用)。

### 7.3 查詢快取 (`src/utils/queryCache.js`)

具 TTL 的記憶體查詢快取，供資料庫讀取使用。可減少熱門路徑上重複的 SQLite 查詢。

| 匯出項目            | 說明                                             |
| ------------------- | ------------------------------------------------ |
| `cachedGet(db, fn)` | 執行 `fn(db)`，並依函式識別 + 資料庫狀態快取結果 |
| `cachedAll(db, fn)` | 與 `cachedGet` 相同，但適用於多列結果            |
| `invalidateCache()` | 清除所有快取項目                                 |

- **最大項目數：** 10,000 (透過 `evictIfNeeded()` 淘汰最舊的項目)
- **TTL：** 每個項目 5 分鐘
- 使用處：`messageCreate.js` (模組權重、閾值)、`handlers/` (伺服器設定)、`guildMemberAdd.js` (模組權重檢查)

### 7.4 回覆輔助函式 (`src/utils/reply.js`)

所有指令處理函式共用的小型包裝函式。

| 匯出項目                                    | 說明                                  |
| ------------------------------------------- | ------------------------------------- |
| `replyEphemeral(interaction, lang, key, v)` | 以暫存回覆傳送在地化訊息              |
| `replyUnknownSubcommand(interaction, lang)` | 暫存的 `reply.unknownSubcommand` 通知 |

### 7.5 設定快照 (`src/utils/configSnapshot.js`)

供 `/profiles create`、`apply` 與 `export` 使用的設定檔快照/還原功能。

| 匯出項目                        | 說明                                                            |
| ------------------------------- | --------------------------------------------------------------- |
| `snapshotConfig(db, guildId)`   | 將 ModuleWeights、ThresholdActions 與 RegexRules 讀取為一個物件 |
| `restoreConfig(db, guildId, d)` | 在單一交易中取代上述資料表，接著使快取失效                      |

---

## 8. 通訊流程

### 訊息處理管線

```
Discord Gateway
    ↓
client.on(Events.MessageCreate)
    ↓
handleMessageCreate(message)
    ↓
1. 啟動引導：取得/建立伺服器設定 + 模組權重 + 閾值
    ↓
2. honeypotTrap.checkHoneypot(message, db)
    ↓ 已觸發？ → applyPressure(isCritical=true) → fastTrack=true
    ↓
3. userProfile.auditAndTrackProfile(member, lang, guildId) → { multiplier, reasons, state }
    ↓
4. 載入提及白名單 (cachedAll) → checkMentionGuard(message, lang, whitelists)
    ↓ 已觸發？ → weight = module_weight * mention_multiplier → applyPressure
    ↓
5. velocityBucket.consumeToken(guildId, userId, channelId)
    ↓ 已超過？ → weight *= multiplier → applyPressure
    ↓
6. regexSandbox.evaluateRegex(pattern, content) [Worker 執行緒]
    ↓ 已符合？ → weight = rule.threat_weight * multiplier → applyPressure
    ↓
7. 將 profile.reasons 收集至 flagReasons (僅當 state === "new" 時)
    ↓
8. highestAction.action 存在？
    ├── 是 → executeSanction:
    │   ├── 刪除訊息
    │   ├── 以私訊傳送原因給使用者
    │   ├── 套用動作 (warn/mute/timeout/kick/ban)
    │   ├── recordSpike(guildId)
    │   └── enqueue(action, ...)
    └── 否 → 跳過
    ↓
9. flagReasons.length > 0？ → enqueue(flag, ...)
    │   state === "cleared" → 送入已清除標記項目 (reply.flag.cleared)
    ↓
完成。 ← 訊息處理函式傳回
```

### 互動路由

```
Discord Gateway
    ↓
client.on(Events.InteractionCreate)
    ↓
handleInteractionCreate(interaction)
    ↓
isAutocomplete?
├── 是 → handleAutocomplete(interaction)
│   ├── profiles apply/remove → 查詢 ConfigProfiles → 回覆
│   └── config regex edit/delete → 查詢 RegexRules → 回覆
└── 否 → isChatInputCommand?
    ├── 是 → COMMANDS[interaction.commandName](interaction, db)
    │   ├── "config"    → handleConfigCommand(interaction, db)  → configRoutes
    │   ├── "actions"   → handleActionsCommand(interaction, db)
    │   ├── "language"  → handleLanguageCommand(interaction, db)
    │   ├── "profiles"  → handleProfilesCommand(interaction, db)
    │   ├── "raid"      → handleRaidCommand(interaction, db)
    │   ├── "debug"     → handleDebugCommand(interaction, db)
    │   ├── "help"      → handleHelpCommand(interaction, db)
    │   └── (無對應項目)   → replyEphemeral(reply.unknownCommand)
    └── 否 → 忽略
```

### 突襲偵測流程

```
recordSpike(guildId) [由 executeSanction 呼叫]
    ↓
raidState Map：增加 spikeCount
    ↓
startRaidDetection() [30 秒間隔]
    ↓
對每個階段 < 3 的伺服器：
    ↓
    視窗已到期 (>60s)？
    ├── 是 → 將 spikeCount 重置為 0，重置 windowStart
    └── 否 → spikeCount ≥ 閾值？
        ├── 是 → escalate(guildId, nextStage)
        │   ├── executeStageTransition (套用慢速模式/鎖定)
        │   ├── 更新記憶體狀態
        │   ├── 將 RaidState 持久化至資料庫
        │   └── enqueue(action, "突襲自動升級...")
        └── 否 → 繼續
```

---

## 9. 執行應用程式

### 前置需求

- Node.js 26 + pnpm 11.22 (透過 corepack)
- Docker (選填，適用於容器化部署)
- 具備下列 Intents 的 Discord 機器人權杖與用戶端 ID：Guilds、GuildMessages、MessageContent、GuildMembers、GuildMessageReactions、GuildModeration

### 快速開始（本機）

```bash
cp .env.example .env
# 編輯 .env，填入你的 CLIENT_ID 與 TOKEN
pnpm install
pnpm dev
```

### Docker

```bash
docker compose up -d --build
```

機器人會在 `ClientReady` 時全域註冊 7 個斜線指令。SQLite 資料會持久化於 `exia_data` 命名磁碟區中。

### 測試

```bash
pnpm test          # 執行所有測試
pnpm test:watch    # 監看模式
pnpm lint          # Prettier 檢查 + ESLint
```

目前的測試套件 (共 139 個測試)：

- `pressureEngine.test.js` — applyPressure、衰減、mutex、fast-track、多伺服器隔離
- `velocityBucket.test.js` — 權杖消耗、補充、多頻道偵測 (包含跨越 20 秒視窗的節奏化垃圾訊息)、自動移除
- `regexSandbox.test.js` — 模式符合、空白內容守衛、逾時
- `honeypotTrap.test.js` — 頻道偵測、管理員白名單、未設定組態的情況
- `userProfile.test.js` — 倍率階段、原因產生、標記狀態轉換 (new/active/cleared)
- `mentionGuard.test.js` — @everyone/@here/@role 觸發、豁免、白名單行為、升級、衰減、上限
- `telemetryQueue.test.js` — 入列、刷新、分塊、欄位限制
- `locale.test.js` — 翻譯、備援、內插、伺服器語言解析
- `queryCache.test.js` — 快取、淘汰、失效
- `raidProtection.test.js` — 階段轉換、自動偵測、權限備份/還原、尖峰視窗

### 關機

在 `SIGINT`/`SIGTERM` 時優雅關機：銷毀 Discord 用戶端，乾淨結束。未處理的拒絕 (rejections) 與用戶端錯誤會被記錄，但不會導致處理程序當機。
