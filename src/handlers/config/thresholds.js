import { clog } from "../../utils/clog.js";
import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

const LOG_TAG = "[src/handlers/config/thresholds.js]";

const TIER_ACTIONS = { 1: "warn", 2: "mute", 3: "kick", 4: "ban" };

/**
 * /config thresholds assign
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function assignThreshold(interaction, db, lang) {
  const tier = interaction.options.getInteger("action_tier", true);
  const pressureLimit = interaction.options.getInteger("pressure_limit", true);
  const deleteSec = interaction.options.getInteger("delete_after") ?? 120;

  const action = TIER_ACTIONS[tier] || "warn";

  db.prepare(
    `INSERT INTO ThresholdActions (guild_id, pressure_tier, action, message_delete_seconds, pressure)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, pressure_tier)
     DO UPDATE SET action = ?, message_delete_seconds = ?, pressure = ?`,
  ).run(
    interaction.guildId,
    tier,
    action,
    deleteSec,
    pressureLimit,
    action,
    deleteSec,
    pressureLimit,
  );
  invalidateCache();

  clog(
    console.log,
    `${LOG_TAG} Tier ${tier} threshold → ${pressureLimit}p => ${action} (delete: ${deleteSec}s) by <@${interaction.user.id}>`,
  );

  await replyEphemeral(interaction, lang, "reply.config.thresholds.assign", {
    tier,
    pressureLimit,
    action,
    deleteSec,
  });
}
