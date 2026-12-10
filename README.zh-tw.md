![version](https://img.shields.io/badge/version-1.4.1-blue)

> **🌐 語言：** [English](README.md) · [日本語](README.ja.md) · [繁體中文](README.zh-tw.md) · [简体中文](README.zh-cn.md)  
> **📄 文件：** [English](DOCUMENTATION.md) · [日本語](DOCUMENTATION.ja.md) · [繁體中文](DOCUMENTATION.zh-tw.md) · [简体中文](DOCUMENTATION.zh-cn.md)  
> **📋 變更記錄：** [English](CHANGELOG.md) · [日本語](CHANGELOG.ja.md) · [繁體中文](CHANGELOG.zh-tw.md) · [简体中文](CHANGELOG.zh-cn.md)

# EXIA: Discord 審核機器人

EXIA 是一款模組化的 Discord 自動審核機器人，以 **Node.js 26** 與 **Discord.js v14** 建構。它採用加權壓力系統，依據可設定的威脅偵測模組，逐步升級處置（警告 → 禁言 → 踢除 → 封鎖），並以持久化的 SQLite 資料庫為後盾。本專案繼承並借鑑既有的反垃圾訊息與審核方法。特別感謝 [User319183/Discord-Anti-Spam-Bot](https://github.com/User319183/Discord-Anti-Spam-Bot)、[Michael-J-Scofield/discord-anti-spam](https://github.com/Michael-J-Scofield/discord-anti-spam)，以及 [Elaina69/Auto-Ban](https://github.com/Elaina69/Auto-Ban)。

AI 免責聲明：
單元測試、註解、文件、README 與變更記錄檔案是由生成式 AI 建立，並在人類撰寫的筆記基礎上改進。程式碼由我本人（人類）撰寫，並經生成式 AI 審查與改進。翻譯是透過 DeepL Translator 取得的。

個人筆記位於 README 檔案的最後。

---

## 功能特色

- **i18n / 多語言：** 內建語言系統，可透過 `/language` 為各伺服器選擇語言；支援日語與英語
- **突襲防護：** 根據處置激增門檻自動升級（3 個階段）；可透過 `/raid` 手動覆寫
- **壓力系統：** 每位使用者/伺服器各自的記憶體內壓力分數，衰減週期為 60 秒；關鍵模組觸發時快速處理（直接封鎖）
- **設定檔：** 快照、還原、匯出與匯入完整的伺服器設定 — 首次使用時自動套用 Standard 設定檔
- **遙測佇列：** 將嵌入內容以批次方式記錄至可設定的頻道，並依處置/標記/指令類別分組
- **DM 處置通知：** 使用者在受到任何警告、禁言、踢除或封鎖之前，都會收到一則說明原因的直接訊息
- **提及白名單：** 每個伺服器各自的使用者/角色允許清單（`/config mention-whitelist`）— 受信任的使用者可以 ping 角色，任何人都可以 ping 白名單上的角色，且不會觸發提及防護標記

---

## 威脅偵測模組

每個模組會依據其設定為系統累積壓力。隨著加入更多模組，這裡也會一併追加說明。

### Velocity Bucket

權杖桶速率限制器。追蹤每位使用者的訊息頻率，偵測快速連續的多頻道垃圾訊息。當訊息速率超過貯桶容量時，會施加壓力。

### Regex Sandbox

在 Worker 執行緒內，依據自訂正規表示式樣式評估訊息內容（ReDoS 安全）。符合可設定的規則，例如邀請網址、黑名單詞彙，或其他以樣式為基礎的內容。

### Honeypot Trap

指定一個受限制的頻道；任何非管理員使用者只要在該頻道傳送訊息，就會透過壓力系統的快速處理機制立即遭封鎖。

### User Profile

稽核使用者的帳號年齡與大頭貼狀態。當帳號較新、沒有大頭貼，或兩者皆同時發生時，會產生一個倍率（1.0x - 2.0x），放大其他模組造成的壓力。

### Mention Guard

偵測非審核人員使用者傳送的 @everyone、@here 與角色提及。套用動態倍率（3.0x - 5.0x），重複違規時升級，使用者傳送正常訊息時則衰減。具有管理訊息權限的使用者，以及伺服器提及白名單上的任何使用者/角色，都可獲得豁免。

---

## 部署

### 前置需求

- **Node.js 26**（本機開發）或 **Docker**（容器化部署）
- [Discord Developer Portal](https://discord.com/developers/applications) 提供的 **Discord 機器人權杖**與**用戶端 ID**，並須啟用下列意圖：
  - `Presence Intent`、`Server Members Intent`、`Message Content Intent`
- **機器人權限：** 使用 [Discord Permission Calculator](https://discordapi.com/permissions.html) 設定下列必要的預設權限，或使用權限整數 `274878000150` 邀請機器人：
  - `View Channels`、`Manage Channels`、`KickMembers`、`BanMembers`、
  - `Send Messages`、`Send Messages in Threads`、`EmbedLinks`、`Manage Messages`、`Read Message History`

### 1. 環境設定

從 `.env.example` 建立 `.env` 檔案：

```env
CLIENT_ID=your_client_id
TOKEN=your_bot_token

LOG_WITH_TIME=true
LOG_TIMEZONE=UTC
```

### 2. Docker 部署

```bash
docker compose up -d --build
```

機器人啟動時會全域註冊 7 個斜線指令：

- `/config` — 管理模組、門檻、正規表示式規則、蜜罐、記錄頻道、提及白名單，並查看設定
- `/actions` — 申訴/重新加入連結、手動封鎖、重新整理成員掃描
- `/language` — 設定伺服器的偏好語言
- `/profiles` — 建立、列出、套用、匯出、匯入與移除設定檔（Standard 設定檔為鎖定狀態）
- `/raid` — 設定突襲階段（0–3），查看目前狀態
- `/debug` — 完整的系統狀態：模組、門檻、目前作用中的壓力分數、遙測佇列
- `/help` — 顯示機器人版本、可用的指令，以及文件連結

SQLite 資料會持久化儲存於具名 Docker 磁碟區（`exia_data`）中。

### 3. 本機開發

```bash
pnpm install
pnpm run dev
```

在收到 `SIGINT`/`SIGTERM` 時，會妥善關閉，並正確銷毀用戶端。

---

## 資料

所有資料都儲存在 `data/exia.db`（SQLite，WAL 模式）中。WAL 檔案（`.db-wal`）包含最新的寫入內容 — 標準的 SQLite 檢視工具必須合併 WAL，才能顯示目前狀態。

# 個人筆記

我擔心一件事已經有一陣子了：我使用過許多不同的 Discord 機器人，它們各自在處理某些情況時都有困難。我建立這個專案，是想將這些方法合併，嘗試把它們「普遍化」成一個機器人，但想得越多，就越覺得這更像是一場大雜燴。這就是為什麼我寬鬆地將這些方法歸類為「模組」。但還有另一項靈感來源值得納入考量：我打造了一個「加權通知系統」，那是一組通訊協定與加權決策機制的組合。這個專案的架構就是借鑑自該系統。未來，我會新增一個專門章節，記錄那些對我所構思出的某些方法有所貢獻的儲存庫。

哦，對了……我也讓這套架構與長期以來我一直使用的開源 Discord 機器人範本有所區別。我知道自己並不是會持續更新過去專案的人，但這是個起點，讓我之後更容易回到這些內容上，尤其是在程式執行時，我還為程式碼加入了極度冗長的輸出。

# 授權

MIT 授權 — 詳情請參閱 [LICENSE](./LICENSE)。
