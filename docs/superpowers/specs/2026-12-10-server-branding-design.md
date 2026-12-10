# Per-server avatar and banner — design

Date: 2026-12-10
Status: awaiting approval

## Intent

Give server admins a way to set the bot's **per-server** avatar and banner, so EXIA can
look native in each guild instead of sharing one global face everywhere.

Discord exposed `banner`, `avatar` and `bio` on `PATCH /guilds/{id}/members/@me`
(_Modify Current Member_) on 2025-09-10, including for bots. discord.js 14.28.1
installed here exposes it as `guild.members.editMe({ avatar, banner, bio, nick })`.
Discord holds the resulting member avatar/banner and returns them on the guild member
object, so **no local storage and no database migration are needed**.

## Goals

- Set and clear the bot's avatar for one guild, at runtime, from a slash command.
- Set and clear the bot's banner for one guild, same path.
- Show current branding state in `/config view` and `/debug`.
- Fail loudly and cheaply: bad file, oversized file, or rate limit produces a clear
  ephemeral reply instead of a silent no-op or a hung interaction.

## Non-goals

- **No bio.** Dropped by decision. Removing it also removes the only reason to store
  anything locally (the member object does not expose `bio`).
- No global avatar/banner changes. `client.user.setAvatar()` / `setBanner()` are never
  called by this feature — they would change the bot in every guild.
- No image URL input. Attachment only.
- No dimension validation or client-side re-encoding; Discord resizes.
- No cross-guild batch branding, no history/undo, no config-profile integration.
- No changelog entry (this repo writes those at release time).

## Anti-goals

- A reset must clear the **per-guild override only**. The global avatar must survive.
- A rate-limited or invalid request must never leave the interaction unanswered.

## Constraints and facts that shape the build

| Fact                                                   | Consequence                                                           |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| `GuildMember` exposes `avatar` / `banner` hashes       | `/config view` and `/debug` read live state for free; no DB columns   |
| `GuildMember` has no `bio`                             | Confirms dropping bio also drops storage                              |
| `editMe` returns and patches the cached member         | State is current immediately after a successful call                  |
| No modals can carry files                              | Must be a slash-command attachment option                             |
| `avatar`/`banner`/`bio` require no guild permission    | Admin gate is command-level only, matching every other config route   |
| Image data accepts PNG/JPEG/GIF only                   | Reject `image/webp`, `image/avif` and friends with a specific message |
| Upload size limit is not documented                    | Impose our own 8 MB cap, checked against `attachment.size`            |
| Rate limit for avatar/banner changes is not documented | 5-minute cooldown, plus explicit 429 handling                         |
| `resolveImage()` fetches an `https://` string itself   | Pass `attachment.url`; no manual download, no base64 handling         |

## Approaches considered

**A. `/config branding <avatar|banner|reset>` — chosen.** All guild settings stay in one
command, the view already lives in `handlers/config/view.js`, and the diff is one handler
file plus three route entries.

**B. New top-level `/branding`.** One step shorter, more discoverable, but invents a
second home for guild settings and a second dispatch path for four subcommands.
Rejected as unnecessary surface.

**C. Fold into `/profiles`.** `/profiles` means config presets (Standard, custom exports).
Overloading it with the bot's Discord profile breaks that meaning. Rejected.

## Command surface

```
/config branding avatar  file:<attachment>     required, ephemeral reply
/config branding banner  file:<attachment>     required, ephemeral reply
/config branding reset   target:<avatar|banner|both>
```

- Group description: "Per-server profile".
- `file` option accepts one attachment; description states "PNG, JPG or GIF up to 8 MB".
- Whole command stays `.setDefaultMemberPermissions(Administrator)`, inherited from
  `/config`.

## Behaviour

### Set (`avatar` / `banner`)

1. Read the attachment.
2. Validate `contentType` against `image/png`, `image/jpeg`, `image/gif`. `null`
   content type falls back to the filename extension.
3. Validate `attachment.size <= 8 MB`.
4. Check the cooldown (see below). If blocked, reply with the remaining time and stop.
5. `deferReply({ flags: Ephemeral })` — the CDN fetch inside `resolveImage()` can exceed
   the 3-second acknowledgement window.
6. `const me = await interaction.guild.members.fetchMe();`
7. `await me.editMe({ avatar: attachment.url, reason: "Server branding set by <tag>" })`
   (or `banner`). The audit-log reason makes the change traceable in Discord's UI.
8. Success reply; on failure, release the cooldown reservation and map the error.

### Reset

`target: avatar` → `editMe({ avatar: null })`, same for `banner`, same call for `both`.
Reset consumes the same cooldown slot as a set, because it hits the same rate-limit
bucket. No file validation involved.

### Cooldown

A module-level `Map<guildId, timestamp>`, `COOLDOWN_MS = 5 * 60 * 1000`, **per guild** (decided).

- One guild's branding change never blocks another guild.
- Reserve before the request, release on failure, so a rejected image does not lock the
  guild out for five minutes.
- Survives only for the process lifetime. Restart clears it — accepted.
- Because Discord's real limiter is almost certainly bot-wide (inference — undocumented),
  two guilds changing branding in the same five minutes can still produce a 429. Those
  are caught and reported with `retry_after` converted to minutes; discord.js's own retry
  handling is left alone.

## `/config view`

Two lines appended to the existing General block. No new field, no layout change, no
thumbnail (scope creep):

```
General
Log Channel: #mod-log
Appeal Contact: Not set
Rejoin Link: Not set
Honeypot: #trap
Honeypot action: Ban (10 min)
Server avatar: Set
Server banner: Not set
```

Source: `interaction.guild.members.me?.avatar` / `?.banner` — truthiness only, rendered
through new `embed.config.general.brandAvatar` / `brandBanner` keys plus a shared
`embed.config.general.set` word ("Set") next to the existing `notSet`.

## `/debug`

Yes, mirrored — technical rather than human. `/debug` is the diagnostic view, and a hash
proves the override is actually applied where a boolean could lie:

```
Server profile: avatar 3f9a2c1b… | banner none
```

Source: the same cached member; hash truncated to 8 characters plus `…`. One
`embed.debug.brandProfile` key with `{avatar}` / `{banner}`.

## Files

| File                                         | Change                                                           |
| -------------------------------------------- | ---------------------------------------------------------------- |
| `src/commands/configuration.js`              | new `branding` group, 3 subcommands, attachment option           |
| `src/handlers/config/branding.js`            | new — set/reset handlers, validation, cooldown                   |
| `src/handlers/config/index.js`               | 3 routes: `branding:avatar`, `branding:banner`, `branding:reset` |
| `src/handlers/config/view.js`                | 2 lines in `generalLines`                                        |
| `src/handlers/debug.js`                      | 1 line in the general block                                      |
| `src/locales/en.json`, `src/locales/ja.json` | ~21 keys each, exact parity                                      |
| `src/handlers/config/branding.test.js`       | new — pure helper tests                                          |
| `DOCUMENTATION.md`, `DOCUMENTATION.ja.md`    | §6.1 config command table + branding behaviour                   |

No changes to `src/core/database.js`, `src/events/*`, or `src/modules/*`.

## Error mapping

| Condition                | Reply                                                |
| ------------------------ | ---------------------------------------------------- |
| Unsupported content type | `invalidType` — "Use PNG, JPG or GIF."               |
| `attachment.size > 8 MB` | `tooLarge` — includes actual size and the 8 MB limit |
| Cooldown active          | `cooldown` — remaining `{minutes}m {seconds}s`       |
| REST 429                 | `rateLimited` — `retry_after` in minutes             |
| Anything else            | `failed` — error code, plus `clog(console.error, …)` |

## Testing

Unit tests cover only the pure parts — no Discord client is available in `vitest`:

- `isSupportedImage()`: png/jpeg/gif pass; webp/avif/null-reject paths; extension fallback.
- `checkCooldown(guildId, now)` / `noteChange(guildId, now)` / `releaseChange(guildId)`:
  independent per guild, expiry after 5 minutes, release on failure.
- `resetTargets()`: `avatar` → `["avatar"]`, `both` → `["avatar","banner"]`.

Manual smoke test required after deploy (no API in CI): set avatar in a test guild,
confirm `/config view` flips to "Set", confirm a second immediate attempt is refused by
the cooldown, confirm reset restores the global avatar.

## Verification

- `pnpm lint` (prettier check + eslint) exits 0.
- `pnpm test` passes, with the new branding tests counted.
- Locale key counts remain equal between `en.json` and `ja.json`.

## Left to the builder

- Exact wording of the Japanese strings.
- Whether the audit-log `reason` includes the invoking tag or the guild name.
- Whether `reset` should also be offered as `clear` — pick one name and stay consistent.
