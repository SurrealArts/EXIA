![version](https://img.shields.io/badge/version-1.4.2-blue)

> **🌐 语言：** [English](README.md) · [日本語](README.ja.md) · [繁體中文](README.zh-tw.md) · [简体中文](README.zh-cn.md)  
> **📄 文档：** [English](DOCUMENTATION.md) · [日本語](DOCUMENTATION.ja.md) · [繁體中文](DOCUMENTATION.zh-tw.md) · [简体中文](DOCUMENTATION.zh-cn.md)  
> **📋 更新日志：** [English](CHANGELOG.md) · [日本語](CHANGELOG.ja.md) · [繁體中文](CHANGELOG.zh-tw.md) · [简体中文](CHANGELOG.zh-cn.md)

# EXIA: Discord 审核机器人

EXIA 是一款模块化的 Discord 自动审核机器人，基于 **Node.js 26** 和 **Discord.js v14** 构建。它采用加权压力系统，根据可配置的威胁检测模块，逐步升级处罚措施（警告 → 禁言 → 踢出 → 封禁），并由持久化的 SQLite 数据库提供支持。本项目继承并借鉴了现有的反垃圾消息和审核方法。特别感谢 [User319183/Discord-Anti-Spam-Bot](https://github.com/User319183/Discord-Anti-Spam-Bot)、[Michael-J-Scofield/discord-anti-spam](https://github.com/Michael-J-Scofield/discord-anti-spam)，以及 [Elaina69/Auto-Ban](https://github.com/Elaina69/Auto-Ban)。

AI 免责声明：
单元测试、注释、文档、README 和更新日志文件均由生成式人工智能创作，并在人工撰写的笔记基础上改进。代码由我本人（人类）编写，并经生成式人工智能审核和改进。翻译通过 DeepL Translator 获得。

个人笔记位于 README 文件的末尾。

---

## 功能特点

- **i18n / 多语言：** 内置区域设置系统，可通过 `/language` 为每个服务器选择语言；支持日语和英语
- **突袭防护：** 根据处罚激增阈值自动升级（3 个阶段）；可通过 `/raid` 手动覆盖
- **压力系统：** 每个用户/服务器在内存中的压力分数，衰减周期为 60 秒；关键模块触发时快速处理（立即封禁）
- **配置文件：** 快照、恢复、导出和导入完整的服务器配置——首次使用时自动应用 Standard 配置文件
- **遥测队列：** 将嵌入内容批量记录到可配置的频道，并按处罚/标记/命令类别分组
- **私信处罚通知：** 用户在受到警告、禁言、踢出或封禁之前，都会收到一条说明原因的私信
- **提及白名单：** 每个服务器各自的用户/角色允许列表（`/config mention-whitelist`）— 受信任的用户可以 ping 角色，白名单中的角色可以被任何人 ping，且不会触发提及防护标记

---

## 威胁检测模块

每个模块都会根据其配置为系统增加压力。随着添加更多模块，这里也会一并补充说明。

### Velocity Bucket

令牌桶限流器。跟踪每个用户的消息频率，检测快速连续的多频道垃圾消息。当消息速率超过存储桶容量时，会施加压力。

### Regex Sandbox

在 Worker 线程内，根据自定义正则表达式模式评估消息内容（ReDoS 安全）。匹配可配置的规则，例如邀请链接、黑名单词汇或其他基于模式的内容。

### Honeypot Trap

指定一个受限频道；任何非管理员用户只要在该频道发送消息，就会通过压力系统的快速处理机制被立即封禁。

### User Profile

审核用户的账号年龄和头像状态。当账号较新、没有头像或两者兼有时，会产生一个倍率（1.0x - 2.0x），放大其他模块施加的压力。

### Mention Guard

检测非审核人员用户发送的 @everyone、@here 和角色提及。应用动态倍率（3.0x - 5.0x），重复违规时升级，用户发送正常消息时衰减。具有管理消息权限的用户，以及服务器提及白名单上的任何用户/角色，都可获得豁免。

---

## 部署

### 前置条件

- **Node.js 26**（本地开发）或 **Docker**（容器化部署）
- 通过 [Discord Developer Portal](https://discord.com/developers/applications) 获取 **Discord 机器人令牌**和**客户端 ID**，并启用以下意图：
  - `Presence Intent`、`Server Members Intent`、`Message Content Intent`
- **机器人权限：** 使用 [Discord Permission Calculator](https://discordapi.com/permissions.html) 设置以下所需的默认权限，或使用权限整数 `274878000150` 邀请机器人：
  - `View Channels`、`Manage Channels`、`KickMembers`、`BanMembers`、
  - `Send Messages`、`Send Messages in Threads`、`EmbedLinks`、`Manage Messages`、`Read Message History`

### 1. 环境设置

从 `.env.example` 创建 `.env` 文件：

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

机器人启动时会全局注册 7 个斜杠命令：

- `/config` — 管理模块、阈值、正则表达式规则、蜜罐、日志频道、提及白名单，并查看配置
- `/actions` — 申诉/重新加入链接、手动封禁、刷新成员扫描
- `/language` — 设置服务器的首选语言
- `/profiles` — 创建、列出、应用、导出、导入和移除配置文件（Standard 配置文件已锁定）
- `/raid` — 设置突袭阶段（0–3），查看当前状态
- `/debug` — 完整系统状态：模块、阈值、当前活动压力分数、遥测队列
- `/help` — 显示机器人版本、可用命令以及文档链接

SQLite 数据会持久保存到名为 `exia_data` 的 Docker 命名卷中。

### 3. 本地开发

```bash
pnpm install
pnpm run dev
```

收到 `SIGINT`/`SIGTERM` 时，会优雅关闭，并正确销毁客户端。

---

## 数据

所有数据都存储在 `data/exia.db`（SQLite，WAL 模式）中。WAL 文件（`.db-wal`）包含最新写入内容——标准的 SQLite 查看工具必须合并 WAL 才能显示当前状态。

# 个人笔记

我担心一件事已经有一段时间了：我使用过许多不同的 Discord 机器人，它们各自处理某些情况时都有问题。我创建这个项目，是想把这些方法合并起来，尝试将它们“普遍化”为一个机器人，但越是考虑扩展，就越觉得这更像是一次拼凑。这就是为什么我宽松地把这些方法归类为“模块”。但还有另一个灵感来源需要考虑：我创建了一个“加权通知系统”，那是一套协议和加权决策机制。这个项目的架构就借鉴了这一思路。将来，我会专门开辟一个章节，记录那些对我构思出的某些方法有所贡献的仓库。

哦，还有……我也让这套架构区别于我长期以来一直使用的开源 Discord 机器人模板。我知道自己并不是会主动更新过去项目的人，但这是一个起点，让我之后更容易回到这些内容上，尤其是在运行时，我为这些代码添加了极其冗长的输出。

# 许可证

MIT 许可证 — 详情请参阅 [LICENSE](./LICENSE)。
