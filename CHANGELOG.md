# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.3] - 2026-12-18

### Security

- Pin Docker base image (`Dockerfile`) from `node:26-slim` to `node:26.15.1-slim` to patch CVE-2026-143945 (V8 `JSON.parse()` UAF vulnerability affecting Node.js `26.0.0–26.15.0`)

## [1.4.2] - 2026-12-10

### Added

- Traditional Chinese (`zh-TW`) and Simplified Chinese (`zh-CN`) language support: new `zh-tw.json` / `zh-cn.json` locale files (281 keys, full parity with English and Japanese), selectable from `/language` like the existing languages and resolved automatically for matching Discord clients. `README`, `DOCUMENTATION`, and `CHANGELOG` now also ship in both Chinese variants, cross-linked from every language's switcher, the documentation trees, and the `/help` docs links
- Drop-in locales: slash-command localizations are generated from the loaded locale files by the new `localizations(key, vars?)` helper in `src/core/locale.js`, and interaction locales resolve to locale files case-insensitively (`zh-TW` → `zh-tw`, `ja-JP` → `ja`) with the guild language as fallback. Adding another Discord-supported locale now only needs a JSON file in `src/locales/`; the loader warns about missing keys, keys not in `en.json`, empty values, and unsupported file names. `/language` choices are built from the locale files (English first, the rest sorted by code) and capped at Discord's 25-choice limit with dropped locales logged as an error

### Changed

- Language names in `/language` and the confirmation reply now come from `Intl.DisplayNames` instead of hand-written strings; the `command.language.options.language.choices.*` keys were removed, and unavailable languages get the new `reply.language.invalid` reply. The `/help` and `/debug` embed titles use plain `EXIA` in every locale. Locale tests now run against temp-dir copies so parallel test files never see a half-written locale file

## [1.4.1] - 2026-12-10

### Security

- Override transitive development dependencies to patched versions, fixing 4 Dependabot advisories reached via `eslint` (none affect the production runtime): `cross-spawn` to `^7.1.1` (installed: 7.1.2), fixing GHSA-ghv9-86vm-4v8m (critical), GHSA-m6qr-m48x-3xhh (high), and GHSA-w3gc-668g-rf8f (high); `minimatch` to `^11.0.10` (installed: 11.0.12), fixing GHSA-3924-r96c-gp9w (low). Both overrides are exempted from the `minimumReleaseAge` gate in `pnpm-workspace.yaml` so the patched versions actually install

## [1.4.0] - 2026-12-10

### Added

- Per-server branding: new `/config branding avatar <file>`, `/config branding banner <file>`, and `/config branding reset <avatar|banner|both>` subcommands let admins set the bot's avatar and banner for the current guild only (via `PATCH /guilds/{id}/members/@me`), without touching the global bot profile or the database — state is read live from Discord. Images must be PNG/JPG/GIF of at most 8 MB (`image/webp`/`image/avif` are rejected); changes are limited to one per guild per 5 minutes, and a failed change does not consume the cooldown. `reset both` clears avatar and banner in a single request
- Customizable honeypot sanctions: new `/config honeypot action <timeout|kick|ban>` and `/config honeypot duration <minutes>` subcommands. The configured action replaces the previous always-ban behaviour (a missing or invalid configuration still defaults to ban); the timeout duration is configurable from 1 to 40320 minutes (default 600 seconds, clamped to Discord's maximum). Both settings persist in the new `GuildConfiguration.honeypot_action` / `honeypot_timeout_seconds` columns (auto-migrated on startup)
- `/config view` now displays the configured honeypot action and the bot's per-server avatar/banner state (`Set` / `Not set`); `/debug` shows the truncated (8-character) branding hashes or `Not set`
- New tests for branding validation/cooldown/error mapping, honeypot action/timeout resolution, and command route completeness (total test count: 170, up from 139)

### Changed

- Core logic overhaul: the monolithic `interactionCreate` dispatcher was split into dedicated handler modules under `src/handlers/` (config channels/modules/regex/thresholds/whitelist/view, actions, profiles, raid, debug, help, autocomplete) behind a shared route table, command registration moved to `src/commands/index.js`, and replies/`/config view` snapshots factored into `src/utils/reply.js` / `src/utils/configSnapshot.js`. Behaviour is unchanged — this is a pure refactor
- Docker image is now only built and published on verified release tags: a `vX.Y.Z` tag must match `package.json`'s `version` and point at the matching version-bump commit, and tag builds now also publish `X.Y.Z` and `X.Y` image tags alongside `latest`. Pushes to `master` and PRs run lint/tests only; deployments should pull `ghcr.io/surrealarts/exia:latest` when redeploying
- Documentation (EN and JA) updated for server branding, honeypot actions, the handler module layout, and the tag-only CI release flow

### Security

- Runtime and CI test job rebuilt on Node 26, fixing CVE-2026-111497
- Lockfile refreshed to patch Dependabot advisories in transitive development dependencies (`vite` / `source-map-js`); the patched versions are pinned via overrides in `pnpm-workspace.yaml`

## [1.3.2] - 2026-08-19

### Added

- Mention whitelist: new `/config mention-whitelist` command group (`user add/remove`, `role add/remove`, `list`) — whitelisted users can ping any role without triggering mention guard flags, and whitelisted roles can be pinged by anyone
- New `MentionUserWhitelist` and `MentionRoleWhitelist` database tables (auto-created on startup via `CREATE TABLE IF NOT EXISTS`) with `idx_mention_user_whitelist_guild` / `idx_mention_role_whitelist_guild` indexes
- `/config view` embed now displays the mention whitelists for the guild
- 14 new unit tests for mention guard whitelists, user profile flag tracking, and paced multi-channel detection (total test count: 139)

### Fixed

- `user_profile` flags no longer re-trigger on every message for persistent conditions (e.g. genuine users without an avatar). Flags are now tracked in memory per guild/user (`new` / `active` / `cleared` states): a condition is flagged once, still amplifies pressure via the multiplier while active, and a `reply.flag.cleared` telemetry entry is enqueued when it resolves
- `/actions refresh`, `guildMemberAdd`, and startup auto-refresh now use the same tracked state — new flags and cleared flags are counted/reported separately instead of re-flagging users on every scan
- Paced multi-channel spam (e.g. GIFs sent across 3+ channels a few seconds apart) evaded the multi-channel detection's 10-second lookback window. `MULTI_CHANNEL_WINDOW_MS` extended from 10s to 20s, and a multi-channel trigger now consumes a token, preventing the trigger from double-stacking with token-exhaustion pressure

### Changed

- `pnpm` updated from 11.12.0 to 11.22.0 (global binary + `packageManager` pin); dependency overrides moved to `pnpm-workspace.yaml` (`undici`, `vite`, `allowBuilds` for better-sqlite3)

### Security

- Override `undici` to `^6.28.0`, fixing 3 Dependabot advisories: GHSA-v3r7-h72x-cjcm (cookie attribute injection), GHSA-8xcm-r25x-g524 (response desynchronization via retry interceptor), GHSA-m8rv-5g2x-5cg5 (CRLF injection via blob-like body type)
- `vitest` updated from 4.1.10 to 4.1.11 with a `vite` override to `^8.2.1`, pulling `postcss` 8.5.17 → 8.5.26 and fixing 2 advisories: GHSA-r28c-9q8g-f849 (path traversal via sourceMappingURL, high) and GHSA-fxqj-rqcc-2cmp (incomplete fix, medium)

## [1.3.1] - 2026-07-27

### Fixed

- Skip pressure application for unmoderatable users (mods/admins) in regex and velocity modules — prevents persistent pressure buildup when the bot cannot timeout the target due to role hierarchy

## [1.3.0] - 2026-07-18

### Added

- New `/help` command: shows bot version (EXIA + discord.js), summary of all 7 slash commands, and links to documentation
- Version line in `/debug` embed: displays EXIA version and discord.js version

### Changed

- Command count updated from 6 to 7 in README and DOCUMENTATION

## [1.2.1] - 2026-07-17

### Security

- Update `discord.js` from 14.26.5 to 14.27.0, pulling in `undici` 6.27.0 (was 6.24.1) to fix 4 Dependabot advisories: GHSA-35p6-xmwp-9g52 (response queue poisoning), GHSA-vxpw-j846-p89q (WebSocket DoS), GHSA-p88m-4jfj-68fv (header injection), GHSA-g8m3-5g58-fq7m (cookie SameSite downgrade)

### Changed

- Code-style formatting applied to documentation and source files (Prettier)

## [1.2.0] - 2026-07-17

### Added

- New `mention_guard` module: detects `@everyone`/`@here`/`@role` mentions from non-moderators with a dynamic escalating multiplier (3.0x–5.0x) that decays on clean messages
- 15 unit tests for mentionGuard module (total test count: 125)
- Japanese translation for Mention Guard section in README.ja.md

### Changed

- `/debug` command now requires Administrator permission (was unrestricted)
- Standard profile expanded from 4 to 5 modules (`mention_guard`, weight: 10)
- Pipeline extended: mention guard check runs after user_profile audit, before velocity check
- `/config view` and `/debug` display effective pressure range for mention_guard
- Documentation updated across README and DOCUMENTATION (EN and JA)

## [1.1.0] - 2026-07-15

### Added

- Full i18n/locale system with per-guild language support (`src/core/locale.js`, `src/locales/`)
- New `/language` command for per-guild language switching
- Query cache with TTL and LRU eviction (`src/utils/queryCache.js`)
- Locale and query cache test suites
- Japanese translations for README and documentation (`README.ja.md`, `DOCUMENTATION.ja.md`)
- Prettier configuration (`.prettierrc.json`, `.prettierignore`)
- Version bump script (`scripts/bump-version.js`)
- `CHANGELOG.md`

### Changed

- All command definitions use `setDescriptionLocalizations()` for native Discord i18n
- All embeds, modals, and replies use `t(lang, key)` instead of hardcoded strings
- All events (guildMemberAdd, interactionCreate, messageCreate, modalSubmit) fully localized
- Telemetry embed title uses guild's configured language
- Telemetry queue: per-guild queues, cache-based channel lookup, chunked message flushing
- Raid protection: capped Maps (`MAX_RAID_STATE_ENTRIES`), `Promise.allSettled` restore, `setClient()` eliminates circular dep
- Regex sandbox: worker pool with dead-worker replacement
- Regex worker: `gi` → `i` flag for single-match semantics
- Pressure engine: `MAX_PRESSURE_ENTRIES` cap, improved decay timer
- Velocity bucket: capped Maps, lazy refill, multi-channel detection
- Honeypot trap: accepts `guildConfig` instead of raw `db`
- Database: `invalidateCache()` on all admin write paths
- `index.js`: non-blocking `setImmediate` per-guild auto-refresh, localized enqueue, exports only `{ client }`
- ESLint: `no-undef: error` with `env: { node: true }`
- Upgrade base image from `node:22-slim` to `node:26-slim`

### Fixed

- Circular dependency between raidProtection and telemetryQueue
- Dead regex workers not being replaced by pool
- Cache not invalidated after guild config write operations
- Regex worker using `gi` flags causing unintended multi-matches
- Telemetry flusher using `.fetch()` instead of `.cache.get()`
- CI pipeline running tests after Docker build instead of before
- Pin `pnpm@11.12.0` for reproducible builds

### Removed

- `src/core/logger.js` (dead pino-based logger)

## [1.0.0] - 2026-07-14

### Added

- Initial release of Exia Discord bot
- Flag-based user moderation with telemetry logging
- Raid protection system with automatic stage escalation
- Regex-based message filtering with sandboxed worker pool
- Pressure engine for rate-limiting and abuse detection
- Multi-language support via locale system
- Per-guild configuration (thresholds, weights, honeypot, log channels)
- SQLite database with migration system and query caching
- CI/CD pipeline with Docker image build and test step
- Dependabot configuration for automated dependency updates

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
