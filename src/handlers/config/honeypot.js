import { t } from "../../core/locale.js";
import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

/**
 * /config honeypot action
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setHoneypotAction(interaction, db, lang) {
  const action = interaction.options.getString("action", true);

  db.prepare(
    `INSERT INTO GuildConfiguration (guild_id, honeypot_action)
     VALUES (?, ?)
     ON CONFLICT(guild_id)
      DO UPDATE SET honeypot_action = ?`,
  ).run(interaction.guildId, action, action);
  invalidateCache();

  const label = t(lang, "command.config.honeypot.action.options.action.choices." + action);
  await replyEphemeral(interaction, lang, "reply.config.honeypot.action", { action: label });
}

/**
 * /config honeypot duration
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setHoneypotDuration(interaction, db, lang) {
  const minutes = interaction.options.getInteger("minutes", true);

  db.prepare(
    `INSERT INTO GuildConfiguration (guild_id, honeypot_timeout_seconds)
     VALUES (?, ?)
     ON CONFLICT(guild_id)
      DO UPDATE SET honeypot_timeout_seconds = ?`,
  ).run(interaction.guildId, minutes * 60, minutes * 60);
  invalidateCache();

  await replyEphemeral(interaction, lang, "reply.config.honeypot.duration", { minutes });
}
