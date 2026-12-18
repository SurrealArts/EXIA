# 変更履歴

このプロジェクトに関するすべての注目すべき変更はこのファイルに記録されます。

フォーマットは [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) に基づき、
このプロジェクトは [Semantic Versioning](https://semver.org/spec/v2.0.0.html) に準拠しています。

## [Unreleased]

## [1.4.3] - 2026-12-18

### セキュリティ

- Docker ベースイメージ（`Dockerfile`）を `node:26-slim` から `node:26.15.1-slim` に固定し、CVE-2026-143945（Node.js `26.0.0–26.15.0` に影響する V8 `JSON.parse()` の UAF 脆弱性）を修正

## [1.4.2] - 2026-12-10

### 追加

- 繁体字中国語（台湾）と簡体字中国語（中国）の言語サポート: 新しい `zh-tw.json` / `zh-cn.json` ロケールファイル（281 キー、英語・日本語と完全一致）、`/language` から既存の言語と同様に選択でき、対応する Discord クライアントに対して自動解決される。`README`、`DOCUMENTATION`、`CHANGELOG` も両方の中国語バリアントで提供され、各言語の切り替え行、ドキュメントツリー、`/help` のドキュメントリンクから相互リンクされる
- ロケールのドロップイン対応: スラッシュコマンドのローカライゼーションは `src/core/locale.js` の新しい `localizations(key, vars?)` ヘルパーにより読み込み済みロケールファイルから生成され、インタラクションのロケールは大文字小文字を区別せずロケールファイルへ解決される（`zh-TW` → `zh-tw`、`ja-JP` → `ja`、フォールバックはギルド言語）。Discord がサポートするロケールの追加は `src/locales/` に JSON ファイルを置くだけで済むようになり、ローダーは不足キー、`en.json` にないキー、空の値、非対応ファイル名を警告する。`/language` の選択肢はロケールファイルから構築され（英語が先頭、残りはコード順）、Discord の 25 選択肢上限でキャップされ、破棄されたロケールはエラーとしてログ出力される

### 変更

- `/language` と確認応答の言語名は手書き文字列ではなく `Intl.DisplayNames` から取得されるようになった。`command.language.options.language.choices.*` キーは削除され、利用できない言語には新しい `reply.language.invalid` 応答が使われる。`/help` と `/debug` の埋め込みタイトルはすべてのロケールでプレーンな `EXIA` を使用する。ロケールテストは一時ディレクトリのコピーに対して実行されるため、並行するテストファイルが書きかけのロケールファイルを見ることはない

## [1.4.1] - 2026-12-10

### セキュリティ

- 推移的開発依存関係を修正済みバージョンにオーバーライドし、`eslint` 経由で到達する 4 件の Dependabot 勧告を修正（いずれも本番ランタイムには影響なし）: `cross-spawn` を `^7.1.1` に（インストール済み: 7.1.2）、GHSA-ghv9-86vm-4v8m（critical）、GHSA-m6qr-m48x-3xhh（high）、GHSA-w3gc-668g-rf8f（high）を修正。`minimatch` を `^11.0.10` に（インストール済み: 11.0.12）、GHSA-3924-r96c-gp9w（low）を修正。どちらのオーバーライドも `pnpm-workspace.yaml` で `minimumReleaseAge` ゲートから除外し、修正済みバージョンが確実にインストールされるようにした

## [1.4.0] - 2026-12-10

### 追加

- サーバーごとのブランディング: 新しい `/config branding avatar <file>`、`/config branding banner <file>`、および `/config branding reset <avatar|banner|both>` サブコマンドにより、管理者はグローバルな Bot プロフィールやデータベースには触れず、現在のギルド限定で Bot のアバターとバナーを設定できる（`PATCH /guilds/{id}/members/@me` 経由）。状態は Discord からライブで読み取られる。画像は PNG/JPG/GIF の 8 MB 以下であること（`image/webp`/`image/avif` は拒否）。変更はギルドごとに 5 分に 1 回までとし、失敗した変更でクールダウンは消費されない。`reset both` はアバターとバナーを 1 回のリクエストでクリアする
- カスタマイズ可能なハニーポット制裁: 新しい `/config honeypot action <timeout|kick|ban>` と `/config honeypot duration <minutes>` サブコマンド。設定されたアクションが従来の常時 ban の動作に取って代わる（設定が存在しない場合や無効な場合は引き続き ban が既定）。タイムアウト時間は 1〜40320 分で設定可能（既定 600 秒、Discord の上限にクランプされる）。どちらの設定も新しい `GuildConfiguration.honeypot_action` / `honeypot_timeout_seconds` カラムに永続化され、起動時に自動マイグレーションされる
- `/config view` に設定中のハニーポットアクションと Bot のサーバー別アバター/バナーの状態（`Set` / `Not set`）を表示し、`/debug` には切り捨てられた（8 文字）ブランディングハッシュまたは `Not set` を表示
- ブランディングの検証/クールダウン/エラー対応、ハニーポットアクション/タイムアウト解決、コマンドルートの完全性に対する新しいテスト（合計テスト数: 170、139 から増加）

### 変更

- コアロジックのオーバーホール: モノリシックな `interactionCreate` ディスパッチャを `src/handlers/` 配下の専用ハンドラモジュール（config の channels/modules/regex/thresholds/whitelist/view、actions、profiles、raid、debug、help、autocomplete）に分割し、共有ルートテーブルを介する形に変更。コマンド登録は `src/commands/index.js` に移動し、返信と `/config view` スナップショットは `src/utils/reply.js` / `src/utils/configSnapshot.js` に抽出。動作は変更なし（純粋なリファクタリング）
- Docker イメージは検証済みリリースタグでのみビルドおよび公開されるように変更: `vX.Y.Z` タグは `package.json` の `version` と一致し、対応するバージョンバンプコミットを指している必要があり、タグビルドでは `latest` に加えて `X.Y.Z` および `X.Y` イメージタグも公開される。`master` へのプッシュと PR では lint/テストのみ実行される。デプロイメントでは再デプロイ時に `ghcr.io/surrealarts/exia:latest` を pull すること
- ドキュメント（英語・日本語）をサーバーブランディング、ハニーポットアクション、ハンドラモジュール構成、およびタグのみの CI リリースフローに合わせて更新

### セキュリティ

- ランタイムと CI テストジョブを Node 26 で再ビルドし、CVE-2026-111497 を修正
- 開発用依存関係（推移的依存）の Dependabot 勧告を修正するためロックファイルを更新（`vite` / `source-map-js`）。修正済みバージョンは `pnpm-workspace.yaml` のオーバーライドで固定

## [1.3.2] - 2026-08-19

### 追加

- メンションホワイトリスト: 新しい `/config mention-whitelist` コマンドグループ (`user add/remove`、`role add/remove`、`list`) — ホワイトリスト登録されたユーザーはメンションガードのフラグなしで任意のロールをメンションでき、登録されたロールは誰でもメンション可能
- 新しい `MentionUserWhitelist` と `MentionRoleWhitelist` データベーステーブル（起動時に `CREATE TABLE IF NOT EXISTS` で自動作成）と `idx_mention_user_whitelist_guild` / `idx_mention_role_whitelist_guild` インデックス
- `/config view` 埋め込みにギルドのメンションホワイトリストを表示
- メンションガードのホワイトリスト、ユーザープロフィールフラグ追跡、ペース配分されたマルチチャンネル検出の 14 の新しい単体テスト（合計テスト数: 139）

### 修正

- `user_profile` フラグが、持続的な条件（例: アバターのない正当なユーザー）でメッセージごとに再トリガーされないよう修正。フラグはギルド/ユーザーごとにインメモリで追跡され（`new` / `active` / `cleared` 状態）、条件は一度だけフラグされ、アクティブ中は乗数でプレッシャーを増幅し続け、条件が解消されると `reply.flag.cleared` テレメトリエントリがエンキューされる
- `/actions refresh`、`guildMemberAdd`、起動時の自動リフレッシュも同じ追跡状態を使用 — スキャンごとにユーザーを再フラグする代わりに、新しいフラグとクリアされたフラグを別々にカウント/報告
- 数秒間隔で 3 チャンネル以上にまたがって送信される GIF スパムなど、ペース配分されたマルチチャンネルスパムが 10 秒のルックバックウィンドウをすり抜けていた問題を修正。`MULTI_CHANNEL_WINDOW_MS` を 10 秒から 20 秒に延長し、マルチチャンネルトリガーがトークンを消費するようになり、トークン枯渇プレッシャーとの二重スタックを防止

### 変更

- `pnpm` を 11.12.0 から 11.22.0 に更新（グローバルバイナリ + `packageManager` ピン）; 依存関係オーバーライドを `pnpm-workspace.yaml` に移動（`undici`、`vite`、better-sqlite3 の `allowBuilds`）

### セキュリティ

- `undici` を `^6.28.0` にオーバーライドし、3 つの Dependabot 勧告を修正: GHSA-v3r7-h72x-cjcm（Cookie 属性インジェクション）、GHSA-8xcm-r25x-g524（リトライインターセプター経由のレスポンス非同期化）、GHSA-m8rv-5g2x-5cg5（blob 型 body 経由の CRLF インジェクション）
- `vitest` を 4.1.10 から 4.1.11 に更新し、`vite` を `^8.2.1` にオーバーライド — `postcss` が 8.5.17 → 8.5.26 になり、2 つの勧告を修正: GHSA-r28c-9q8g-f849（sourceMappingURL 経由のパストラバーサル、高）、GHSA-fxqj-rqcc-2cmp（不完全な修正、中）

## [1.3.1] - 2026-07-27

### 修正

- 権限階層によりBotがタイムアウトできないユーザー（モデレーター/管理者）へのプレッシャー適用をスキップ — regex・velocityモジュールで不要なプレッシャー蓄積を防止

## [1.3.0] - 2026-07-18

### 追加

- 新しい `/help` コマンド: ボットバージョン（EXIA + discord.js）、全7つのスラッシュコマンドの概要、ドキュメントへのリンクを表示
- `/debug` 埋め込みにバージョン行を追加: EXIA バージョンと discord.js バージョンを表示

### 変更

- README と DOCUMENTATION のコマンド数を6から7に更新

## [1.2.1] - 2026-07-17

### セキュリティ

- `discord.js` を 14.26.5 から 14.27.0 に更新し、`undici` 6.27.0（以前は 6.24.1）にすることで 4 つの Dependabot 勧告を修正: GHSA-35p6-xmwp-9g52（レスポンスキュー Poisoning）、GHSA-vxpw-j846-p89q（WebSocket DoS）、GHSA-p88m-4jfj-68fv（ヘッダーインジェクション）、GHSA-g8m3-5g58-fq7m（Cookie SameSite ダウングレード）

### 変更

- ドキュメントとソースファイルにコードスタイルのフォーマットを適用（Prettier）

## [1.2.0] - 2026-07-17

### 追加

- 新しい `mention_guard` モジュール: モデレーター以外のユーザーからの `@everyone`/`@here`/`@role` メンションを検出し、クリーンなメッセージで減衰する動的エスカレーション乗数（3.0x～5.0x）を適用
- mentionGuard モジュールの 15 の単体テスト（合計テスト数: 125）
- README.ja.md に Mention Guard セクションの日本語翻訳を追加

### 変更

- `/debug` コマンドに Administrator 権限が必要になりました（以前は制限なし）
- Standard プロフィールを 4 モジュールから 5 モジュールに拡張（`mention_guard`、重み: 10）
- パイプラインを拡張: メンションガードチェックを user_profile 監査の後、ベロシティチェックの前に追加
- `/config view` と `/debug` で mention_guard の有効圧力範囲を表示
- README と DOCUMENTATION（英語・日本語）のドキュメントを更新

## [1.1.0] - 2026-07-15

### Added

- サーバーごとの言語設定に対応した本格的な i18n/ロケールシステム（`src/core/locale.js`、`src/locales/`）
- サーバーごとの言語切り替えを可能にする新しい `/language` コマンド
- TTL と LRU 削除を備えたクエリキャッシュ（`src/utils/queryCache.js`）
- ロケールとクエリキャッシュのテストスイート
- README とドキュメントの日本語翻訳（`README.ja.md`、`DOCUMENTATION.ja.md`）
- Prettier 設定（`.prettierrc.json`、`.prettierignore`）
- バージョンバンプスクリプト（`scripts/bump-version.js`）
- `CHANGELOG.md`

### Changed

- すべてのコマンド定義が Discord ネイティブ i18n の `setDescriptionLocalizations()` を使用
- すべての埋め込み、モーダル、返信がハードコードされた文字列ではなく `t(lang, key)` を使用
- すべてのイベント（guildMemberAdd、interactionCreate、messageCreate、modalSubmit）を完全にローカライズ
- テレメトリ埋め込みタイトルがサーバーの設定言語を使用
- テレメトリキュー：サーバーごとのキュー、キャッシュベースのチャンネル検索、チャンク分割によるメッセージフラッシュ
- レイド保護：Map の上限設定（`MAX_RAID_STATE_ENTRIES`）、`Promise.allSettled` による復元、`setClient()` で循環依存を解消
- 正規表現サンドボックス：デッドワーカーを自動置換するワーカープール
- 正規表現ワーカー：`gi` → `i` フラグに変更し単一マッチに
- 圧力エンジン：`MAX_PRESSURE_ENTRIES` 上限、減衰タイマーの改善
- ベロシティバケット：Map の上限設定、遅延リフィル、マルチチャンネル検出
- ハニーポットトラップ：生の `db` ではなく `guildConfig` を受け取るよう変更
- データベース：すべての管理用書き込みパスで `invalidateCache()` を実行
- `index.js`：ノンブロッキング `setImmediate` によるサーバーごとの自動リフレッシュ、ローカライズされたエンキュー、`{ client }` のみをエクスポート
- ESLint：`no-undef: error`、`env: { node: true }`
- ベースイメージを `node:22-slim` から `node:26-slim` にアップグレード

### Fixed

- raidProtection と telemetryQueue の間の循環依存
- プールがデッドワーカーを置換しない問題
- ギルド設定の書き込み後にキャッシュが無効化されない問題
- 正規表現ワーカーの `gi` フラグによる意図しない複数マッチ
- テレメトリフラッシャーが `.cache.get()` ではなく `.fetch()` を使用していた問題
- Docker ビルドの後ではなく前にテストを実行するよう CI パイプラインを修正
- 再現可能なビルドのために `pnpm@11.12.0` を固定

### Removed

- `src/core/logger.js`（使用されていなかった pino ベースのロガー）

## [1.0.0] - 2026-07-14

### Added

- Exia Discord ボットの初回リリース
- テレメトリログによるフラグベースのユーザー管理
- 自動ステージエスカレーションによるレイド保護システム
- サンドボックス化されたワーカープールを使用した正規表現ベースのメッセージフィルタリング
- レート制限と悪用検出のための圧力エンジン
- ロケールシステムによる多言語サポート
- サーバーごとの設定（しきい値、重み、ハニーポット、ログチャンネル）
- マイグレーションシステムとクエリキャッシュを備えた SQLite データベース
- Docker イメージビルドとテストステップを含む CI/CD パイプライン
- 自動依存関係更新のための Dependabot 設定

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
