# Per-server avatar and banner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a guild admin set the bot's per-server avatar and banner with `/config branding`, and show the current state in `/config view` and `/debug`.

**Architecture:** One new handler module (`src/handlers/config/branding.js`) holds validation, a per-guild cooldown, and a shared `changeBranding()` that calls `guild.members.editMe()`. A new `/config branding` subcommand group is routed through the existing dispatcher. Avatar and banner hashes are read live from `guild.members.me`, so nothing is stored and no migration runs.

**Tech Stack:** Node 26, discord.js 14.28.1, better-sqlite3 (untouched), vitest, ESLint + Prettier.

**Spec:** `docs/superpowers/specs/2026-12-10-server-branding-design.md`

## Global Constraints

- discord.js 14.28.1 is what the lockfile resolves; `GuildMemberManager#editMe({ avatar, banner, bio, nick })` and `fetchMe()` exist there.
- Never call `client.user.setAvatar()` or `client.user.setBanner()` — they change the bot in every guild.
- No database writes, no schema migration. `src/core/database.js` must not change.
- Admin permission is inherited from `/config`; do not add a per-subcommand permission check.
- Avatar/banner require no guild permission, so there is no permission error path.
- Cooldown is 5 minutes, per guild (`COOLDOWN_MS = 5 * 60 * 1000`).
- Image cap is 8 MB (`8 * 1024 * 1024`), checked against `attachment.size`.
- Accepted types: `image/png`, `image/jpeg`, `image/gif` only. `image/webp` and `image/avif` are rejected.
- `en.json` and `ja.json` must keep identical key sets (282 keys after Task 2).
- Prettier: 2 spaces, double quotes, semicolons, trailing commas, `printWidth` 100.
- Handler functions are routed as `(interaction, db, lang)`; branding does not use `db`, so name the parameter `_db` (ESLint `argsIgnorePattern: "^_"`).

## Review Focus

1. An attachment with `contentType: null` (common on mobile uploads) but a `.png`/`.jpg` name must be accepted, not rejected — Task 1 test.
2. Exactly 8 MB must be accepted and 8 MB + 1 byte rejected — Task 1 test.
3. A failed change must release the cooldown so an immediate retry is allowed — Task 4 test.
4. One guild's cooldown must not block another guild — Task 1 and Task 4 tests.
5. Resetting when no per-server image is set must still succeed by sending `null`, not surface an error — Task 4 test.

---

### Task 1: Validation and cooldown helpers

**Files:**

- Create: `src/handlers/config/branding.js`
- Test: `src/handlers/config/branding.test.js`

**Interfaces:**

- Consumes: nothing.
- Produces: `COOLDOWN_MS: number`, `MAX_IMAGE_BYTES: number`, `ALLOWED_TYPES: string[]`,
  `isSupportedImage(attachment: {contentType?: string|null, name?: string}) => boolean`,
  `isTooLarge(attachment: {size?: number}) => boolean`,
  `checkCooldown(guildId: string, now?: number) => number` (remaining ms, `0` when free),
  `noteChange(guildId: string, now?: number) => void`,
  `releaseChange(guildId: string) => void`.

- [ ] **Step 1: Write the failing test**

```js
import { describe, it, expect } from "vitest";
import {
  isSupportedImage,
  isTooLarge,
  checkCooldown,
  noteChange,
  releaseChange,
  COOLDOWN_MS,
  MAX_IMAGE_BYTES,
} from "./branding.js";

describe("isSupportedImage", () => {
  it("accepts png, jpeg and gif content types", () => {
    expect(isSupportedImage({ contentType: "image/png", name: "a.png" })).toBe(true);
    expect(isSupportedImage({ contentType: "image/jpeg", name: "a.jpg" })).toBe(true);
    expect(isSupportedImage({ contentType: "image/gif", name: "a.gif" })).toBe(true);
  });

  it("rejects types Discord's image data does not accept", () => {
    expect(isSupportedImage({ contentType: "image/webp", name: "a.webp" })).toBe(false);
    expect(isSupportedImage({ contentType: "image/avif", name: "a.avif" })).toBe(false);
    expect(isSupportedImage({ contentType: "text/plain", name: "a.png" })).toBe(false);
  });

  it("falls back to the extension when the content type is missing", () => {
    expect(isSupportedImage({ contentType: null, name: "photo.png" })).toBe(true);
    expect(isSupportedImage({ contentType: null, name: "photo.JPEG" })).toBe(true);
    expect(isSupportedImage({ contentType: null, name: "photo.webp" })).toBe(false);
    expect(isSupportedImage({ contentType: null, name: "noextension" })).toBe(false);
  });
});

describe("isTooLarge", () => {
  it("accepts up to and including 8 MB", () => {
    expect(isTooLarge({ size: 1024 })).toBe(false);
    expect(isTooLarge({ size: MAX_IMAGE_BYTES })).toBe(false);
  });

  it("rejects one byte over 8 MB", () => {
    expect(isTooLarge({ size: MAX_IMAGE_BYTES + 1 })).toBe(true);
  });

  it("accepts an unknown size and lets Discord decide", () => {
    expect(isTooLarge({})).toBe(false);
  });
});

describe("per-guild cooldown", () => {
  it("allows the first change", () => {
    expect(checkCooldown("g-fresh", 1_000)).toBe(0);
  });

  it("blocks for 5 minutes after a change, then frees", () => {
    noteChange("g-a", 1_000);
    expect(checkCooldown("g-a", 1_000)).toBe(COOLDOWN_MS);
    expect(checkCooldown("g-a", 1_000 + COOLDOWN_MS - 1)).toBe(1);
    expect(checkCooldown("g-a", 1_000 + COOLDOWN_MS)).toBe(0);
  });

  it("keeps guilds independent", () => {
    noteChange("g-b", 5_000);
    expect(checkCooldown("g-c", 5_000)).toBe(0);
  });

  it("releases the guild on failure", () => {
    noteChange("g-d", 1_000);
    releaseChange("g-d");
    expect(checkCooldown("g-d", 1_000)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/handlers/config/branding.test.js`
Expected: FAIL — cannot resolve `./branding.js`.

- [ ] **Step 3: Implement the module header and helpers in `src/handlers/config/branding.js`**

```js
const LOG_TAG = "[src/handlers/config/branding.js]";

export const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/gif"];
const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "gif"];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const COOLDOWN_MS = 5 * 60 * 1000;

/** @type {Map<string, number>} guildId → timestamp of the last accepted change */
const lastChangeAt = new Map();
```

Extension fallback: `name.split(".").pop().toLowerCase()`; a name with no dot returns the whole
name, which will not match, so it fails as intended. `isSupportedImage` checks `contentType`
first and only falls back when it is falsy.

`isTooLarge` returns `size > MAX_IMAGE_BYTES`, so an `undefined` size is allowed and Discord
decides.

`checkCooldown` returns `0` immediately when the guild has no recorded change, otherwise
`Math.max(0, last + COOLDOWN_MS - now)`.
`noteChange` sets the map entry; `releaseChange` deletes it.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/handlers/config/branding.test.js`
Expected: PASS — 10 tests.

- [ ] **Step 5: Commit**

```bash
git add src/handlers/config/branding.js src/handlers/config/branding.test.js
git commit -m "feat: add branding validation and cooldown helpers"
```

---

### Task 2: Locale keys

**Files:**

- Modify: `src/locales/en.json` (257 → 282 keys)
- Modify: `src/locales/ja.json` (257 → 282 keys)

**Interfaces:**

- Consumes: nothing.
- Produces: the 25 keys below, used by Tasks 3–5.

- [ ] **Step 1: Add the English keys**

```json
"command.config.branding.description": "Per-server profile",
"command.config.branding.avatar.description": "Set the bot's avatar in this server",
"command.config.branding.avatar.options.file.description": "PNG, JPG or GIF up to 8 MB",
"command.config.branding.banner.description": "Set the bot's banner in this server",
"command.config.branding.banner.options.file.description": "PNG, JPG or GIF up to 8 MB",
"command.config.branding.reset.description": "Clear a per-server image and fall back to the global one",
"command.config.branding.reset.options.target.description": "Which image to clear",
"command.config.branding.reset.options.target.choices.avatar": "Avatar",
"command.config.branding.reset.options.target.choices.banner": "Banner",
"command.config.branding.reset.options.target.choices.both": "Both",
"reply.config.branding.avatar": "Server avatar updated.",
"reply.config.branding.banner": "Server banner updated.",
"reply.config.branding.reset.avatar": "Server avatar cleared — falling back to the global one.",
"reply.config.branding.reset.banner": "Server banner cleared — falling back to the global one.",
"reply.config.branding.reset.both": "Server avatar and banner cleared.",
"reply.config.branding.invalidType": "That file isn't a supported image. Use **PNG, JPG or GIF**.",
"reply.config.branding.tooLarge": "That image is **{size} MB** — the limit is **8 MB**.",
"reply.config.branding.cooldown": "Profile images were changed recently. Try again in about **{minutes} minutes**.",
"reply.config.branding.rateLimited": "Discord is rate-limiting profile changes. Try again in about **{minutes} minutes**.",
"reply.config.branding.rejected": "Discord rejected that image. Try a different PNG, JPG or GIF.",
"reply.config.branding.failed": "Couldn't update the profile image (error {code}).",
"embed.config.general.set": "Set",
"embed.config.general.brandAvatar": "Server avatar: {state}",
"embed.config.general.brandBanner": "Server banner: {state}",
"embed.debug.brandProfile": "Server profile: avatar {avatar} | banner {banner}"
```

- [ ] **Step 2: Add the Japanese keys**

```json
"command.config.branding.description": "サーバーごとのプロフィール",
"command.config.branding.avatar.description": "このサーバーでのBotのアバターを設定",
"command.config.branding.avatar.options.file.description": "PNG・JPG・GIF（最大8MB）",
"command.config.branding.banner.description": "このサーバーでのBotのバナーを設定",
"command.config.branding.banner.options.file.description": "PNG・JPG・GIF（最大8MB）",
"command.config.branding.reset.description": "サーバー個別の画像を解除し、グローバル設定に戻す",
"command.config.branding.reset.options.target.description": "解除する画像",
"command.config.branding.reset.options.target.choices.avatar": "アバター",
"command.config.branding.reset.options.target.choices.banner": "バナー",
"command.config.branding.reset.options.target.choices.both": "両方",
"reply.config.branding.avatar": "サーバーのアバターを更新しました。",
"reply.config.branding.banner": "サーバーのバナーを更新しました。",
"reply.config.branding.reset.avatar": "サーバーのアバターを解除しました — グローバル設定に戻ります。",
"reply.config.branding.reset.banner": "サーバーのバナーを解除しました — グローバル設定に戻ります。",
"reply.config.branding.reset.both": "サーバーのアバターとバナーを解除しました。",
"reply.config.branding.invalidType": "対応していない画像形式です。**PNG・JPG・GIF** を使用してください。",
"reply.config.branding.tooLarge": "画像サイズが **{size}MB** です — 上限は **8MB** です。",
"reply.config.branding.cooldown": "プロフィール画像を最近変更しました。約**{minutes}分**後に再試行してください。",
"reply.config.branding.rateLimited": "Discordがプロフィール変更をレート制限しています。約**{minutes}分**後に再試行してください。",
"reply.config.branding.rejected": "Discordが画像を拒否しました。別のPNG・JPG・GIFを試してください。",
"reply.config.branding.failed": "プロフィール画像を更新できませんでした（エラー {code}）。",
"embed.config.general.set": "設定済み",
"embed.config.general.brandAvatar": "サーバーのアバター: {state}",
"embed.config.general.brandBanner": "サーバーのバナー: {state}",
"embed.debug.brandProfile": "サーバープロフィール: アバター {avatar} | バナー {banner}"
```

- [ ] **Step 3: Verify parity**

Run:

```bash
python3 -c "
import json
en=json.load(open('src/locales/en.json')); ja=json.load(open('src/locales/ja.json'))
print(len(en), len(ja), sorted(set(en)-set(ja)), sorted(set(ja)-set(en)))
"
```

Expected: `282 282 [] []`

- [ ] **Step 4: Commit**

```bash
git add src/locales/en.json src/locales/ja.json
git commit -m "feat: add branding locale keys"
```

---

### Task 3: `/config branding` subcommand group

**Files:**

- Modify: `src/commands/configuration.js` (insert the group after the `honeypot` group, before `logchannel`)

**Interfaces:**

- Consumes: locale keys from Task 2.
- Produces: command path `config branding avatar|banner|reset`, with option names `file` (attachment, required) and `target` (string, required, choices `avatar`/`banner`/`both`).

- [ ] **Step 1: Add the group**

Follow the existing pattern exactly — every description gets `setDescriptionLocalizations({ ja: t("ja", …) })` and every choice gets `name_localizations`:

- `.addSubcommandGroup` named `branding`, description `command.config.branding.description`.
- Subcommand `avatar`: description `...branding.avatar.description`; one
  `.addAttachmentOption` named `file`, description `...branding.avatar.options.file.description`,
  `.setRequired(true)`.
- Subcommand `banner`: same shape with the `banner` keys.
- Subcommand `reset`: description `...branding.reset.description`; one `.addStringOption` named
  `target`, description `...branding.reset.options.target.description`, `.setRequired(true)`,
  `.addChoices` with `{ value: "avatar" }`, `{ value: "banner" }`, `{ value: "both" }` using the
  `.choices.*` locale keys.

- [ ] **Step 2: Verify the built JSON**

Run:

```bash
node --input-type=module -e "
import { configCommand } from './src/commands/configuration.js';
const g = configCommand.toJSON().options.find((o) => o.name === 'branding');
console.log(g.type, g.options.map((s) => s.name).join(','));
const avatar = g.options.find((s) => s.name === 'avatar');
console.log(avatar.options.map((o) => o.name + ':' + o.type + ':' + o.required).join(' '));
const reset = g.options.find((s) => s.name === 'reset');
console.log(reset.options[0].choices.map((c) => c.value).join(','));
"
```

Expected: `2 avatar,banner,reset`, then `file:11:true`, then `avatar,banner,both`.

- [ ] **Step 3: Run lint**

Run: `pnpm exec prettier --check src/commands/configuration.js`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 4: Commit**

```bash
git add src/commands/configuration.js
git commit -m "feat: add branding slash subcommands"
```

---

### Task 4: Handlers, error mapping, and routing

**Files:**

- Modify: `src/handlers/config/branding.js` (append handlers)
- Modify: `src/handlers/config/index.js`
- Test: `src/handlers/config/branding.test.js` (append)

**Interfaces:**

- Consumes: helpers from Task 1, locale keys from Task 2, command options from Task 3.
- Produces: `setBrandAvatar(interaction, _db, lang)`, `setBrandBanner(interaction, _db, lang)`,
  `resetBranding(interaction, _db, lang)`, `changeBranding(interaction, lang, patch, successKey)`.

- [ ] **Step 1: Write the failing tests**

Append to `src/handlers/config/branding.test.js`, adding `changeBranding` to the existing
`./branding.js` import and one new top-level import:

```js
import { t } from "../../core/locale.js";

function makeInteraction({ guildId, fail } = {}) {
  const edits = [];
  const replies = [];
  const me = {
    editMe: async (patch) => {
      edits.push(patch);
      if (fail) {
        throw fail;
      }
    },
  };
  return {
    guildId,
    user: { tag: "admin#0001" },
    guild: { members: { fetchMe: async () => me } },
    deferReply: async () => {},
    editReply: async (content) => replies.push(content),
    reply: async (payload) => replies.push(payload.content),
    edits,
    replies,
  };
}

describe("changeBranding", () => {
  it("applies the patch, records a reason, and confirms", async () => {
    const i = makeInteraction({ guildId: "h-ok" });
    await changeBranding(i, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    expect(i.edits[0].avatar).toBe("https://cdn/a.png");
    expect(i.edits[0].reason).toContain("admin#0001");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.avatar"));
  });

  it("refuses a second change inside the cooldown window", async () => {
    const i = makeInteraction({ guildId: "h-twice" });
    await changeBranding(i, "en", { banner: "https://cdn/b.png" }, "reply.config.branding.banner");
    await changeBranding(i, "en", { banner: "https://cdn/c.png" }, "reply.config.branding.banner");
    expect(i.edits).toHaveLength(1);
    expect(i.replies[1]).toBe(t("en", "reply.config.branding.cooldown", { minutes: 5 }));
  });

  it("does not block another guild", async () => {
    const a = makeInteraction({ guildId: "h-guild-a" });
    const b = makeInteraction({ guildId: "h-guild-b" });
    await changeBranding(a, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    await changeBranding(b, "en", { avatar: "https://cdn/b.png" }, "reply.config.branding.avatar");
    expect(b.edits).toHaveLength(1);
  });

  it("releases the cooldown when the change fails", async () => {
    const fail = Object.assign(new Error("boom"), { status: 500 });
    const i = makeInteraction({ guildId: "h-fail", fail });
    await changeBranding(i, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.failed", { code: "unknown" }));
    expect(checkCooldown("h-fail")).toBe(0);
  });

  it("reports a 429 as a rate limit in minutes", async () => {
    const fail = Object.assign(new Error("429"), { status: 429, rawError: { retry_after: 120 } });
    const i = makeInteraction({ guildId: "h-429", fail });
    await changeBranding(i, "en", { banner: "https://cdn/a.png" }, "reply.config.branding.banner");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.rateLimited", { minutes: 2 }));
  });

  it("clears both images in one call", async () => {
    const i = makeInteraction({ guildId: "h-reset" });
    await changeBranding(
      i,
      "en",
      { avatar: null, banner: null },
      "reply.config.branding.reset.both",
    );
    expect(i.edits[0]).toEqual({
      avatar: null,
      banner: null,
      reason: expect.stringContaining("admin#0001"),
    });
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.reset.both"));
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/handlers/config/branding.test.js`
Expected: FAIL — `changeBranding` is not exported.

- [ ] **Step 3: Implement `changeBranding` and the three handlers**

`changeBranding(interaction, lang, patch, successKey)`:

1. `const remaining = checkCooldown(interaction.guildId)`; if `> 0`, reply
   `replyEphemeral(interaction, lang, "reply.config.branding.cooldown", { minutes: Math.ceil(remaining / 60_000) })`
   and return.
2. `noteChange(interaction.guildId)`.
3. `await interaction.deferReply({ flags: MessageFlags.Ephemeral })` — the CDN fetch inside
   `resolveImage()` can exceed the 3-second ack window.
4. `const me = await interaction.guild.members.fetchMe()`.
5. `await me.editMe({ ...patch, reason: \`Server branding set by ${interaction.user.tag}\` })`.
6. `await interaction.editReply(t(lang, successKey))`.
7. `catch (err)`: `releaseChange(interaction.guildId)`, `clog(console.error, …)` with the guild id
   and `err?.message`, then `await interaction.editReply(t(lang, key, vars))` from the mapper.

Error mapper (module-private `describeBrandingError(err)`), in this order:

| Condition             | Key                                 | Vars                                                                                                       |
| --------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `err?.status === 429` | `reply.config.branding.rateLimited` | `{ minutes: Math.ceil(seconds / 60) }` where `seconds = err.rawError?.retry_after ?? err.retryAfter ?? 60` |
| `err?.code === 50035` | `reply.config.branding.rejected`    | `{}`                                                                                                       |
| otherwise             | `reply.config.branding.failed`      | `{ code: err?.code ?? "unknown" }`                                                                         |

Handlers:

```js
export async function setBrandAvatar(interaction, _db, lang) {
  const attachment = interaction.options.getAttachment("file", true);
  if (!(await imageIsValid(interaction, lang, attachment))) {
    return;
  }
  await changeBranding(
    interaction,
    lang,
    { avatar: attachment.url },
    "reply.config.branding.avatar",
  );
}
```

Add the imports this task needs at the top of `branding.js`: `{ MessageFlags }` from
`discord.js`, `{ clog }` from `../../utils/clog.js`, `{ t }` from `../../core/locale.js`, and
`{ replyEphemeral }` from `../../utils/reply.js`.

`setBrandBanner` is identical with `banner` and its key. `resetBranding` reads
`interaction.options.getString("target", true)` and calls
`changeBranding(interaction, lang, patch, "reply.config.branding.reset." + target)`, where the
patch is both fields set to null when target is both, otherwise only that one field set to null.

`imageIsValid(interaction, lang, attachment)` replies and returns `false` when
`!isSupportedImage(attachment)` (`reply.config.branding.invalidType`) or
`isTooLarge(attachment)` (`reply.config.branding.tooLarge` with
`{ size: (attachment.size / (1024 * 1024)).toFixed(1) }`), otherwise returns `true`.

- [ ] **Step 4: Route the subcommands**

In `src/handlers/config/index.js`, import the three handlers and add:

```js
"branding:avatar": setBrandAvatar,
"branding:banner": setBrandBanner,
"branding:reset": resetBranding,
```

- [ ] **Step 5: Run tests and lint**

Run: `pnpm vitest run src/handlers/config/branding.test.js`
Expected: PASS — 16 tests.

Run: `pnpm lint`
Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/handlers/config/branding.js src/handlers/config/branding.test.js src/handlers/config/index.js
git commit -m "feat: apply per-server avatar and banner"
```

---

### Task 5: Config view and debug output

**Files:**

- Modify: `src/handlers/config/view.js:201-219`
- Modify: `src/handlers/debug.js:59-70`

**Interfaces:**

- Consumes: `embed.config.general.set`, `embed.config.general.brandAvatar`,
  `embed.config.general.brandBanner`, `embed.debug.brandProfile`, `embed.debug.notSet`.
- Produces: nothing importable.

- [ ] **Step 1: Add two lines to `generalLines` in `view.js`**

After the `embed.config.general.honeypotAction` entry:

```js
t(lang, "embed.config.general.brandAvatar", {
  state: interaction.guild.members.me?.avatar
    ? t(lang, "embed.config.general.set")
    : t(lang, "embed.config.general.notSet"),
}),
t(lang, "embed.config.general.brandBanner", {
  state: interaction.guild.members.me?.banner
    ? t(lang, "embed.config.general.set")
    : t(lang, "embed.config.general.notSet"),
}),
```

- [ ] **Step 2: Verify the rendered view**

Run:

```bash
node --input-type=module -e "
import { showConfigView } from './src/handlers/config/view.js';
const row = { honeypot_action: 'ban', honeypot_timeout_seconds: 600, active_profile: 'Standard' };
const db = { prepare: () => ({ get: () => row, all: () => [] }) };
let out;
await showConfigView(
  { guildId: 'g1', guild: { name: 'G', members: { me: { avatar: 'abc', banner: null } } }, reply: async (p) => { out = p; } },
  db,
  'en',
);
console.log(out.embeds[0].data.fields[0].value);
"
```

Expected: contains `Server avatar: Set` and `Server banner: Not set`.

- [ ] **Step 3: Add the debug line**

In `src/handlers/debug.js`, after the honeypot entry in `lines.push(...)`:

```js
t(lang, "embed.debug.brandProfile", {
  avatar: interaction.guild.members.me?.avatar
    ? `${interaction.guild.members.me.avatar.slice(0, 8)}…`
    : t(lang, "embed.debug.notSet"),
  banner: interaction.guild.members.me?.banner
    ? `${interaction.guild.members.me.banner.slice(0, 8)}…`
    : t(lang, "embed.debug.notSet"),
}),
```

- [ ] **Step 4: Verify the debug line was added**

Run: `grep -c "embed.debug.brandProfile" src/handlers/debug.js`
Expected: `1`

- [ ] **Step 5: Run the full suite and lint**

Run: `pnpm test -- --run && pnpm lint`
Expected: all tests pass, lint exits 0.

- [ ] **Step 6: Commit**

```bash
git add src/handlers/config/view.js src/handlers/debug.js
git commit -m "feat: show server branding in config view and debug"
```

---

### Task 6: Documentation

**Files:**

- Modify: `DOCUMENTATION.md` (tree ~line 90, config handler table ~line 500, view bullets ~line 516, command list ~line 847, debug section ~line 921)
- Modify: `DOCUMENTATION.ja.md` (same locations, Japanese)

**Interfaces:**

- Consumes: nothing.
- Produces: nothing importable.

- [ ] **Step 1: Update the English documentation**

1. Directory tree: add `│   │   │   ├── branding.js         # branding avatar / banner / reset` above the `channels.js` line.
2. Config handler table: add three rows.

```
| `branding avatar` | Sets the bot's per-server avatar from an attachment (PNG/JPG/GIF, ≤ 8 MB)   |
| `branding banner` | Sets the bot's per-server banner from an attachment (PNG/JPG/GIF, ≤ 8 MB)   |
| `branding reset`  | Clears one or both per-server images, falling back to the global ones        |
```

3. View bullets: add

```
- Server avatar/banner lines show `Set` or `Not set`, read live from the guild member object
```

4. After the view bullets, add a paragraph:

```
Branding changes call `PATCH /guilds/{id}/members/@me` (`guild.members.editMe`) and are
rate-limited to one change per guild every 5 minutes. Nothing is stored locally: the current
avatar and banner are read from the cached guild member, and a reset sends `null` so Discord
falls back to the bot's global image. `image/webp` and `image/avif` are rejected; only PNG,
JPG and GIF are accepted. A 429 from Discord is reported with its `retry_after` in minutes.
```

5. Command list: add `branding` to the groups line and these lines to the structure block:

```
/config branding avatar <file>
/config branding banner <file>
/config branding reset <avatar|banner|both>
```

6. Add `Branding reset choices: avatar, banner, both` next to the other choice lines.
7. Debug section: extend the embed description with "and the bot's per-server profile (avatar
   and banner hashes, truncated to 8 characters, or `Not set`)".

- [ ] **Step 2: Mirror every change in the Japanese documentation**

Same seven edits, translated. Keep the command syntax blocks identical.

- [ ] **Step 3: Verify formatting**

Run: `pnpm exec prettier --check DOCUMENTATION.md DOCUMENTATION.ja.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 4: Commit**

```bash
git add DOCUMENTATION.md DOCUMENTATION.ja.md
git commit -m "docs: document server branding"
```

---

## Final verification

- [ ] `pnpm lint` exits 0.
- [ ] `pnpm test -- --run` passes with the 16 branding tests included.
- [ ] `git status --short` is clean.
- [ ] Manual smoke test in a test guild (requires the deployed bot, not part of CI):
      `/config branding avatar` with a PNG → success; `/config view` shows `Server avatar: Set`;
      a second immediate run is refused with the cooldown message; `/config branding reset
avatar` restores the global avatar; `/debug` shows the truncated hash.
