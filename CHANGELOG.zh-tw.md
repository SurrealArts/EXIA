# 變更記錄

這個專案的所有重要變更都會記錄在此檔案中。

格式基於 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)，
且本專案遵循 [Semantic Versioning](https://semver.org/spec/v2.0.0.html)。

## [Unreleased]

## [1.4.3] - 2026-12-18

### 安全性

- 將 Docker 基底映像（`Dockerfile`）從 `node:26-slim` 固定為 `node:26.15.1-slim`，以修補 CVE-2026-143945（影響 Node.js `26.0.0–26.15.0` 的 V8 `JSON.parse()` UAF 漏洞）

## [1.4.2] - 2026-12-10

### 新增

- 繁體中文（台灣）與簡體中文（中國）語言支援：新增 `zh-tw.json` / `zh-cn.json` 語系檔案（281 個鍵，與英文、日文完整對齊），可如現有語言般在 `/language` 中選用，並會自動對應到使用相同語系的 Discord 用戶端。`README`、`DOCUMENTATION` 與 `CHANGELOG` 現在也提供兩種中文版本，並在各語言的切換列、文件目錄樹與 `/help` 的文件連結中互相連結
- 可直接放入的語系：斜線指令的本地化改由 `src/core/locale.js` 新增的 `localizations(key, vars?)` 輔助函式從已載入的語系檔案產生，互動語系則以不區分大小寫的方式對應到語系檔案（`zh-TW` → `zh-tw`、`ja-JP` → `ja`），並以伺服器語言作為備援。新增另一個 Discord 支援的語系現在只需在 `src/locales/` 放入 JSON 檔案；載入器會警告缺失的鍵、不在 `en.json` 中的鍵、空值與不支援的檔案名稱。`/language` 的選項改由語系檔案建立（英文置於最前，其餘依代碼排序），並受 Discord 的 25 個選項上限限制，被捨棄的語系會以錯誤記錄在日誌中

### 變更

- `/language` 與確認回覆中的語言名稱現在改自 `Intl.DisplayNames` 產生，不再使用手寫字串；`command.language.options.language.choices.*` 鍵已移除，無法使用的語言則改用新的 `reply.language.invalid` 回覆。`/help` 與 `/debug` 嵌入標題在所有語系中均使用 plain `EXIA`。語系測試現在改在暫存目錄的副本上執行，並行測試檔案不會再讀到寫入一半的語系檔案

## [1.4.1] - 2026-12-10

### 安全性

- 將傳遞性開發相依性的覆寫改為已修補版本，修復經由 `eslint` 觸及的 4 項 Dependabot 安全性公告（皆不影響生產執行環境）：將 `cross-spawn` 覆寫為 `^7.1.1`（已安裝：7.1.2），修復 GHSA-ghv9-86vm-4v8m（critical）、GHSA-m6qr-m48x-3xhh（high）與 GHSA-w3gc-668g-rf8f（high）；將 `minimatch` 覆寫為 `^11.0.10`（已安裝：11.0.12），修復 GHSA-3924-r96c-gp9w（low）。兩項覆寫皆在 `pnpm-workspace.yaml` 中豁免於 `minimumReleaseAge` 閘門外，確保已修補版本能實際安裝

## [1.4.0] - 2026-12-10

### 新增

- 伺服器專屬品牌設定：新增 `/config branding avatar <file>`、`/config branding banner <file>` 與 `/config branding reset <avatar|banner|both>` 子指令，讓管理員僅為目前的伺服器設定機器人的頭像與橫幅（透過 `PATCH /guilds/{id}/members/@me`），不會觸及全域機器人個人資料或資料庫——狀態即時從 Discord 讀取。圖片必須為 PNG/JPG/GIF 且不超過 8 MB（`image/webp`/`image/avif` 會被拒絕）；變更次數限制為每伺服器每 5 分鐘一次，變更失敗不會消耗冷卻時間。`reset both` 會以單一請求清除頭像與橫幅
- 可自訂的蜜罐處罰：新增 `/config honeypot action <timeout|kick|ban>` 與 `/config honeypot duration <minutes>` 子指令。設定的執行動作會取代先前一律封禁的行為（設定缺失或無效時仍預設為封禁）；逾時時間可設定為 1 至 40320 分鐘（預設 600 秒，並依 Discord 上限截斷）。兩項設定皆會保存於新的 `GuildConfiguration.honeypot_action` / `honeypot_timeout_seconds` 欄位（啟動時自動遷移）
- `/config view` 現在會顯示已設定的蜜罐執行動作，以及機器人在各伺服器上的頭像/橫幅狀態（`Set` / `Not set`）；`/debug` 會顯示經過截斷（8 個字元）的品牌設定雜湊值或 `Not set`
- 新增測試，涵蓋品牌設定驗證/冷卻/錯誤對應、蜜罐執行動作/逾時解析，以及指令路由完整性（測試總數：170，較先前的 139 增加）

### 變更

- 核心邏輯重構：將單體式的 `interactionCreate` 分派器拆分為 `src/handlers/` 底下的專用處理模組（設定中的 channels/modules/regex/thresholds/whitelist/view、actions、profiles、raid、debug、help、autocomplete），並置於共用的路由表之後；指令註冊已移至 `src/commands/index.js`，回覆與 `/config view` 快照已抽取至 `src/utils/reply.js` / `src/utils/configSnapshot.js`。行為不變——這是一次純粹的重構
- Docker 映像現在僅在經過驗證的發行標籤上建置與發佈：`vX.Y.Z` 標籤必須與 `package.json` 的 `version` 相符，並指向對應的版本提升提交，且標籤建置現在也會連同 `latest` 一併發佈 `X.Y.Z` 與 `X.Y` 映像標籤。推送至 `master` 與 PR 只會執行 lint/測試；部署時重新部署應拉取 `ghcr.io/surrealarts/exia:latest`
- 文件（英文與日文）已更新，涵蓋伺服器品牌設定、蜜罐執行動作、處理模組佈局，以及僅限標籤的 CI 發行流程

### 安全性

- 執行環境與 CI 測試工作在 Node 26 上重新建置，修復 CVE-2026-111497
- 重新整理鎖定檔案，以修補傳遞性開發相依性中的 Dependabot 公告（`vite` / `source-map-js`）；已修補的版本透過 `pnpm-workspace.yaml` 中的覆寫進行鎖定

## [1.3.2] - 2026-08-19

### 新增

- 提及白名單：新增 `/config mention-whitelist` 指令群組（`user add/remove`、`role add/remove`、`list`）——白名單中的使用者可以提及任何身分組而不會觸發提及防護旗標，白名單中的身分組則可由任何人提及
- 新增 `MentionUserWhitelist` 與 `MentionRoleWhitelist` 資料表（啟動時透過 `CREATE TABLE IF NOT EXISTS` 自動建立），並附有 `idx_mention_user_whitelist_guild` / `idx_mention_role_whitelist_guild` 索引
- `/config view` 嵌入現在會顯示該伺服器的提及白名單
- 新增 14 項單元測試，涵蓋提及防護白名單、使用者個人資料旗標追蹤，以及節奏化多頻道偵測（測試總數：139）

### 修正

- 對於持續性條件（例如沒有頭像的真實使用者），`user_profile` 旗標不再在每則訊息上重複觸發。旗標現在會依伺服器/使用者在記憶體中追蹤（`new` / `active` / `cleared` 狀態）：條件只會被旗標一次，處於作用中時仍會透過乘數放大壓力，條件解除時則會排入一筆 `reply.flag.cleared` 遙測項目
- `/actions refresh`、`guildMemberAdd` 與啟動時的自動重新整理現在使用相同的追蹤狀態——新的旗標與已清除的旗標會分別計數/回報，而不會在每次掃描時重複將使用者旗標化
- 節奏化多頻道垃圾訊息（例如每隔幾秒在 3 個以上頻道傳送 GIF）避開了多頻道偵測的 10 秒回溯視窗。`MULTI_CHANNEL_WINDOW_MS` 已從 10 秒延伸至 20 秒，且多頻道觸發現在會消耗一個權杖，防止觸發與權杖耗盡壓力重複疊加

### 變更

- `pnpm` 已從 11.12.0 更新至 11.22.0（全域二進位檔 + `packageManager` 鎖定）；相依性覆寫已移至 `pnpm-workspace.yaml`（`undici`、`vite`、better-sqlite3 的 `allowBuilds`）

### 安全性

- 將 `undici` 覆寫為 `^6.28.0`，修復 3 項 Dependabot 公告：GHSA-v3r7-h72x-cjcm（Cookie 屬性注入）、GHSA-8xcm-r25x-g524（透過重試攔截器的回應不同步化）、GHSA-m8rv-5g2x-5cg5（透過 blob 型別主體的 CRLF 注入）
- `vitest` 已從 4.1.10 更新至 4.1.11，並加上 `vite` 覆寫為 `^8.2.1`，拉入 `postcss` 8.5.17 → 8.5.26 並修復 2 項公告：GHSA-r28c-9q8g-f849（透過 sourceMappingURL 的路徑遍歷，high）與 GHSA-fxqj-rqcc-2cmp（修復不完整，medium）

## [1.3.1] - 2026-07-27

### 修正

- 在 regex 與 velocity 模組中，跳過對無法管理使用者的壓力套用（版主/管理員）——當機器人因身分組階級無法逾時處罰目標時，防止壓力持續累積

## [1.3.0] - 2026-07-18

### 新增

- 新增 `/help` 指令：顯示機器人版本（EXIA + discord.js）、全部 7 個斜線指令的摘要，以及文件連結
- `/debug` 嵌入中的版本行：顯示 EXIA 版本與 discord.js 版本

### 變更

- README 與 DOCUMENTATION 中的指令數量已從 6 更新為 7

## [1.2.1] - 2026-07-17

### 安全性

- 將 `discord.js` 從 14.26.5 更新至 14.27.0，並拉入 `undici` 6.27.0（原為 6.24.1），以修復 4 項 Dependabot 公告：GHSA-35p6-xmwp-9g52（回應佇列污染）、GHSA-vxpw-j846-p89q（WebSocket DoS）、GHSA-p88m-4jfj-68fv（表頭注入）、GHSA-g8m3-5g58-fq7m（Cookie SameSite 降級）

### 變更

- 已對文件與原始碼檔案套用程式碼風格格式化（Prettier）

## [1.2.0] - 2026-07-17

### 新增

- 新增 `mention_guard` 模組：偵測非版主使用者發出的 `@everyone`/`@here`/`@role` 提及，並套用隨乾淨訊息衰減的動態升級乘數（3.0x–5.0x）
- `mentionGuard` 模組的 15 項單元測試（測試總數：125）
- README.ja.md 的 Mention Guard 區段日文翻譯

### 變更

- `/debug` 指令現在需要 Administrator 權限（先前無限制）
- Standard 個人資料已從 4 個模組擴展至 5 個模組（`mention_guard`，權重：10）
- 管線已延伸：提及防護檢查在 user_profile 審核之後、velocity 檢查之前執行
- `/config view` 與 `/debug` 會顯示 mention_guard 的有效壓力範圍
- 文件已在 README 與 DOCUMENTATION（英文與日文）中更新

## [1.1.0] - 2026-07-15

### 新增

- 完整的 i18n/語系系統，支援各伺服器語言設定（`src/core/locale.js`、`src/locales/`）
- 新增 `/language` 指令，用於切換各伺服器語言
- 具 TTL 與 LRU 淘汰的查詢快取（`src/utils/queryCache.js`）
- 語系與查詢快取測試套件
- README 與文件的日文翻譯（`README.ja.md`、`DOCUMENTATION.ja.md`）
- Prettier 設定（`.prettierrc.json`、`.prettierignore`）
- 版本提升腳本（`scripts/bump-version.js`）
- `CHANGELOG.md`

### 變更

- 所有指令定義皆使用 `setDescriptionLocalizations()` 以符合 Discord 原生 i18n
- 所有嵌入、模態框與回覆皆使用 `t(lang, key)`，而非寫死的字串
- 所有事件（guildMemberAdd、interactionCreate、messageCreate、modalSubmit）皆已完整在地化
- 遙測嵌入標題使用伺服器設定的語言
- 遙測佇列：各伺服器專屬佇列、基於快取的頻道查找、分塊傳送訊息
- 突襲防護：Map 已設定上限（`MAX_RAID_STATE_ENTRIES`）、使用 `Promise.allSettled` 還原、`setClient()` 消除循環相依
- Regex 沙箱：具備故障工作者替換功能的工作者池
- Regex 工作者：`gi` 旗標改為 `i` 旗標，以符合單一比對語意
- 壓力引擎：`MAX_PRESSURE_ENTRIES` 上限、改善衰減計時器
- Velocity 儲存桶：Map 已設定上限、延遲補充、多頻道偵測
- 蜜罐陷阱：改為接受 `guildConfig`，而非原始的 `db`
- 資料庫：所有管理員寫入路徑皆呼叫 `invalidateCache()`
- `index.js`：以非阻塞的 `setImmediate` 進行各伺服器自動重新整理、已在地化的排入佇列、僅匯出 `{ client }`
- ESLint：`no-undef: error`，並設定 `env: { node: true }`
- 基礎映像已從 `node:22-slim` 升級至 `node:26-slim`

### 修正

- raidProtection 與 telemetryQueue 之間的循環相依
- 工作者池未替換故障的 regex 工作者
- 伺服器設定寫入操作後快取未失效的問題
- Regex 工作者使用 `gi` 旗標導致非預期的多重比對
- 遙測刷新器使用 `.fetch()` 而非 `.cache.get()`
- CI 管線在 Docker 建置之後而非之前執行測試的問題
- 鎖定 `pnpm@11.12.0` 以確保可重現建置

### 移除

- `src/core/logger.js`（已無用、以 pino 為基礎的記錄器）

## [1.0.0] - 2026-07-14

### 新增

- Exia Discord 機器人的初始發行版
- 具備遙測記錄的旗標式使用者管理
- 具備自動階段升級的突襲防護系統
- 使用沙箱化工作者池的 regex 型訊息過濾
- 用於速率限制與濫用偵測的壓力引擎
- 透過語系系統的多語言支援
- 各伺服器設定（閾值、權重、蜜罐、記錄頻道）
- 具備遷移系統與查詢快取的 SQLite 資料庫
- 包含 Docker 映像建置與測試步驟的 CI/CD 管線
- 用於自動相依性更新的 Dependabot 設定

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
