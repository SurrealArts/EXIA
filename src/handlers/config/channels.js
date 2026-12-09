import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

/**
 * /config honeypot set
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setHoneypotChannel(interaction, db, lang) {
  const channel = interaction.options.getChannel("target_channel", true);

  db.prepare(
    `INSERT INTO GuildConfiguration (guild_id, honeypot_channel_id)
     VALUES (?, ?)
     ON CONFLICT(guild_id)
      DO UPDATE SET honeypot_channel_id = ?`,
  ).run(interaction.guildId, channel.id, channel.id);
  invalidateCache();

  await replyEphemeral(interaction, lang, "reply.config.honeypot.set", { channelId: channel.id });
}

/**
 * /config logchannel set
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setLogChannel(interaction, db, lang) {
  const channel = interaction.options.getChannel("target_channel", true);

  db.prepare(
    `INSERT INTO GuildConfiguration (guild_id, log_channel_id)
     VALUES (?, ?)
     ON CONFLICT(guild_id)
      DO UPDATE SET log_channel_id = ?`,
  ).run(interaction.guildId, channel.id, channel.id);
  invalidateCache();

  await replyEphemeral(interaction, lang, "reply.config.logchannel.set", { channelId: channel.id });
}
