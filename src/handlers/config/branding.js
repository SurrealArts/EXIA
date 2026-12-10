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
