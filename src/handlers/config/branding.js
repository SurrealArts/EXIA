import { MessageFlags } from "discord.js";
import { clog } from "../../utils/clog.js";
import { t } from "../../core/locale.js";
import { replyEphemeral } from "../../utils/reply.js";

const LOG_TAG = "[src/handlers/config/branding.js]";

export const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/gif"];
const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "gif"];
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const COOLDOWN_MS = 5 * 60 * 1000;

/** @type {Map<string, number>} guildId → timestamp of the last accepted change */
const lastChangeAt = new Map();

/**
 * Whether Discord's image data accepts this attachment's content type.
 * Falls back to the filename extension only when the content type is missing.
 * @param {{contentType?: string|null, name?: string}} attachment
 * @returns {boolean}
 */
export function isSupportedImage(attachment) {
  if (attachment?.contentType) {
    return ALLOWED_TYPES.includes(attachment.contentType);
  }

  const extension = (attachment?.name ?? "").split(".").pop().toLowerCase();
  return ALLOWED_EXTENSIONS.includes(extension);
}

/**
 * Whether the attachment exceeds the 8 MB limit. An unknown size is allowed
 * so Discord can reject it.
 * @param {{size?: number}} attachment
 * @returns {boolean}
 */
export function isTooLarge(attachment) {
  return (attachment?.size ?? 0) > MAX_IMAGE_BYTES;
}

/**
 * Remaining cooldown for a guild in milliseconds, or 0 when it may change.
 * @param {string} guildId
 * @param {number} [now]
 * @returns {number}
 */
export function checkCooldown(guildId, now = Date.now()) {
  const last = lastChangeAt.get(guildId);
  if (last === undefined) {
    return 0;
  }

  return Math.max(0, last + COOLDOWN_MS - now);
}

/**
 * Records an accepted change for the guild.
 * @param {string} guildId
 * @param {number} [now]
 */
export function noteChange(guildId, now = Date.now()) {
  lastChangeAt.set(guildId, now);
}

/**
 * Drops the guild's cooldown, for example when the Discord call failed.
 * @param {string} guildId
 */
export function releaseChange(guildId) {
  lastChangeAt.delete(guildId);
}

/**
 * Maps a Discord failure to the localized reply key and variables to show.
 * @param {{status?: number, code?: number|string, rawError?: {retry_after?: number}, retryAfter?: number}} err
 * @returns {{key: string, vars: Record<string, unknown>}}
 */
function describeBrandingError(err) {
  if (err?.status === 429) {
    const seconds = err.rawError?.retry_after ?? err.retryAfter ?? 60;
    return {
      key: "reply.config.branding.rateLimited",
      vars: { minutes: Math.ceil(seconds / 60) },
    };
  }

  if (err?.code === 50035) {
    return { key: "reply.config.branding.rejected", vars: {} };
  }

  return { key: "reply.config.branding.failed", vars: { code: err?.code ?? "unknown" } };
}

/**
 * Applies a branding patch to the bot's per-server profile, respecting the
 * per-guild cooldown and reporting failures with a localized message.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {string} lang
 * @param {{avatar?: string|null, banner?: string|null}} patch
 * @param {string} successKey
 */
export async function changeBranding(interaction, lang, patch, successKey) {
  const remaining = checkCooldown(interaction.guildId);
  if (remaining > 0) {
    await replyEphemeral(interaction, lang, "reply.config.branding.cooldown", {
      minutes: Math.ceil(remaining / 60_000),
    });
    return;
  }

  noteChange(interaction.guildId);

  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const me = await interaction.guild.members.fetchMe();
    await me.editMe({ ...patch, reason: `Server branding set by ${interaction.user.tag}` });
    await interaction.editReply(t(lang, successKey));
  } catch (err) {
    releaseChange(interaction.guildId);
    clog(
      console.error,
      `${LOG_TAG} Branding change failed for guild ${interaction.guildId}:`,
      err?.message,
    );
    const { key, vars } = describeBrandingError(err);
    await interaction.editReply(t(lang, key, vars));
  }
}

/**
 * Replies and returns false when the attachment is not a supported image.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {string} lang
 * @param {import('discord.js').Attachment} attachment
 * @returns {Promise<boolean>}
 */
async function imageIsValid(interaction, lang, attachment) {
  if (!isSupportedImage(attachment)) {
    await replyEphemeral(interaction, lang, "reply.config.branding.invalidType");
    return false;
  }

  if (isTooLarge(attachment)) {
    await replyEphemeral(interaction, lang, "reply.config.branding.tooLarge", {
      size: (attachment.size / (1024 * 1024)).toFixed(1),
    });
    return false;
  }

  return true;
}

/**
 * /config branding avatar
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} _db
 * @param {string} lang
 */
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

/**
 * /config branding banner
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} _db
 * @param {string} lang
 */
export async function setBrandBanner(interaction, _db, lang) {
  const attachment = interaction.options.getAttachment("file", true);
  if (!(await imageIsValid(interaction, lang, attachment))) {
    return;
  }
  await changeBranding(
    interaction,
    lang,
    { banner: attachment.url },
    "reply.config.branding.banner",
  );
}

/**
 * /config branding reset
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} _db
 * @param {string} lang
 */
export async function resetBranding(interaction, _db, lang) {
  const target = interaction.options.getString("target", true);

  const patch = target === "both" ? { avatar: null, banner: null } : { [target]: null };

  await changeBranding(interaction, lang, patch, `reply.config.branding.reset.${target}`);
}
