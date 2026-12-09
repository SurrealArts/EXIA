import { MessageFlags } from "discord.js";
import { clog } from "../../utils/clog.js";
import { t } from "../../core/locale.js";
import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

const LOG_TAG = "[src/handlers/config/whitelist.js]";

/**
 * Add or remove a user on the mention whitelist.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function updateUserWhitelist(interaction, db, lang) {
  const action = interaction.options.getString("action", true);
  const target = interaction.options.getUser("user", true);

  if (action === "add") {
    db.prepare("INSERT OR IGNORE INTO MentionUserWhitelist (guild_id, user_id) VALUES (?, ?)").run(
      interaction.guildId,
      target.id,
    );
    clog(
      console.log,
      `${LOG_TAG} User <@${target.id}> added to mention whitelist by <@${interaction.user.id}> (guild ${interaction.guildId})`,
    );
    await replyEphemeral(interaction, lang, "reply.config.mentionWhitelist.user.add", {
      userId: target.id,
    });
  } else {
    db.prepare("DELETE FROM MentionUserWhitelist WHERE guild_id = ? AND user_id = ?").run(
      interaction.guildId,
      target.id,
    );
    clog(
      console.log,
      `${LOG_TAG} User <@${target.id}> removed from mention whitelist by <@${interaction.user.id}> (guild ${interaction.guildId})`,
    );
    await replyEphemeral(interaction, lang, "reply.config.mentionWhitelist.user.remove", {
      userId: target.id,
    });
  }

  invalidateCache();
}

/**
 * Add or remove a role on the mention whitelist.
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function updateRoleWhitelist(interaction, db, lang) {
  const action = interaction.options.getString("action", true);
  const target = interaction.options.getRole("role", true);

  if (action === "add") {
    db.prepare("INSERT OR IGNORE INTO MentionRoleWhitelist (guild_id, role_id) VALUES (?, ?)").run(
      interaction.guildId,
      target.id,
    );
    clog(
      console.log,
      `${LOG_TAG} Role <@&${target.id}> added to mention whitelist by <@${interaction.user.id}> (guild ${interaction.guildId})`,
    );
    await replyEphemeral(interaction, lang, "reply.config.mentionWhitelist.role.add", {
      roleId: target.id,
    });
  } else {
    db.prepare("DELETE FROM MentionRoleWhitelist WHERE guild_id = ? AND role_id = ?").run(
      interaction.guildId,
      target.id,
    );
    clog(
      console.log,
      `${LOG_TAG} Role <@&${target.id}> removed from mention whitelist by <@${interaction.user.id}> (guild ${interaction.guildId})`,
    );
    await replyEphemeral(interaction, lang, "reply.config.mentionWhitelist.role.remove", {
      roleId: target.id,
    });
  }

  invalidateCache();
}

/**
 * /config mention-whitelist list
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function listWhitelist(interaction, db, lang) {
  const users = db
    .prepare("SELECT user_id FROM MentionUserWhitelist WHERE guild_id = ? ORDER BY user_id")
    .all(interaction.guildId);

  const roles = db
    .prepare("SELECT role_id FROM MentionRoleWhitelist WHERE guild_id = ? ORDER BY role_id")
    .all(interaction.guildId);

  if (users.length === 0 && roles.length === 0) {
    await replyEphemeral(interaction, lang, "reply.config.mentionWhitelist.list.none");
    return;
  }

  const userLines = users.map((row) => `<@${row.user_id}>`).join("\n");
  const roleLines = roles.map((row) => `<@&${row.role_id}>`).join("\n");

  const lines = [
    t(lang, "reply.config.mentionWhitelist.list.user", {
      users: userLines || t(lang, "reply.config.mentionWhitelist.list.empty"),
    }),
    t(lang, "reply.config.mentionWhitelist.list.role", {
      roles: roleLines || t(lang, "reply.config.mentionWhitelist.list.empty"),
    }),
  ];

  await interaction.reply({ content: lines.join("\n"), flags: MessageFlags.Ephemeral });
}
