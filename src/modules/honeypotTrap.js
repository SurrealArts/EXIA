import { clog } from "../utils/clog.js";

const LOG_TAG = "[src/modules/honeypotTrap.js]";

/** Sanctions a honeypot trigger may apply. */
const HONEYPOT_ACTIONS = ["timeout", "kick", "ban"];

/** Fallback timeout when guild configuration is missing or invalid. */
const DEFAULT_HONEYPOT_TIMEOUT_SECONDS = 600;

/** Upper bound for the configurable timeout (28 days, as accepted by Discord). */
const MAX_HONEYPOT_TIMEOUT_SECONDS = 40320 * 60;

/**
 * Resolve the sanction configured for honeypot triggers.
 * @param {{ honeypot_action?: string }|null|undefined} guildConfig
 * @returns {"timeout"|"kick"|"ban"}
 */
export function resolveHoneypotAction(guildConfig) {
  const action = guildConfig?.honeypot_action;
  return HONEYPOT_ACTIONS.includes(action) ? action : "ban";
}

/**
 * Resolve the honeypot timeout duration in milliseconds.
 * Falls back to 600 seconds when unset and clamps to the Discord maximum.
 * @param {{ honeypot_timeout_seconds?: number }|null|undefined} guildConfig
 * @returns {number}
 */
export function resolveHoneypotTimeoutMs(guildConfig) {
  const configuredSeconds = guildConfig?.honeypot_timeout_seconds;
  const seconds = configuredSeconds > 0 ? configuredSeconds : DEFAULT_HONEYPOT_TIMEOUT_SECONDS;
  return Math.min(seconds, MAX_HONEYPOT_TIMEOUT_SECONDS) * 1000;
}

export function checkHoneypot(message, guildConfig) {
  const userId = message.author?.id ?? "unknown";
  const channelId = message.channelId;

  if (!guildConfig?.honeypot_channel_id) {
    clog(console.log, `${LOG_TAG} <@${userId}> check: no honeypot configured — triggered=false`);
    return { triggered: false, whitelisted: false };
  }

  clog(
    console.log,
    `${LOG_TAG} <@${userId}> check: honeypot channel = <#${guildConfig.honeypot_channel_id}>, current channel = <#${channelId}>`,
  );

  if (message.channelId !== guildConfig.honeypot_channel_id) {
    clog(console.log, `${LOG_TAG} <@${userId}> check: not in honeypot channel — triggered=false`);
    return { triggered: false, whitelisted: false };
  }

  const whitelisted = message.member?.permissions.has("Administrator") ?? false;
  clog(
    console.log,
    `${LOG_TAG} <@${userId}> check: in honeypot channel, whitelisted=${whitelisted} (Admin permission)`,
  );

  if (whitelisted) {
    clog(
      console.log,
      `${LOG_TAG} <@${userId}> whitelisted admin bypassed honeypot trap in <#${channelId}>`,
    );
    return { triggered: true, whitelisted: true };
  }

  clog(
    console.warn,
    `${LOG_TAG} <@${userId}> TRIGGERED honeypot in <#${channelId}> — initiating fast-track sanction`,
  );

  return { triggered: true, whitelisted: false };
}
