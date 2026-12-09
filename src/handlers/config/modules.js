import { clog } from "../../utils/clog.js";
import { t } from "../../core/locale.js";
import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

const LOG_TAG = "[src/handlers/config/modules.js]";

/**
 * /config modules toggle
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function toggleModule(interaction, db, lang) {
  const moduleName = interaction.options.getString("target_module", true);
  const activeState = interaction.options.getBoolean("active_state", true);

  const existing = db
    .prepare("SELECT weight, is_critical FROM ModuleWeights WHERE guild_id = ? AND module_name = ?")
    .get(interaction.guildId, moduleName);

  const weight = existing ? existing.weight : 0;
  const isCritical = existing ? existing.is_critical : 0;

  db.prepare(
    `INSERT INTO ModuleWeights (guild_id, module_name, weight, is_critical, is_enabled)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, module_name)
     DO UPDATE SET is_enabled = ?`,
  ).run(
    interaction.guildId,
    moduleName,
    weight,
    isCritical,
    activeState ? 1 : 0,
    activeState ? 1 : 0,
  );
  invalidateCache();

  clog(
    console.log,
    `${LOG_TAG} Module "${moduleName}" toggled ${activeState ? "ON" : "OFF"} (weight: ${weight}, critical: ${isCritical}) by <@${interaction.user.id}>`,
  );

  await replyEphemeral(interaction, lang, "reply.config.modules.toggle", {
    moduleName,
    activeState: t(lang, activeState ? "status.enabled" : "status.disabled"),
  });
}

/**
 * /config modules weight
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setModuleWeight(interaction, db, lang) {
  const moduleName = interaction.options.getString("target_module", true);
  const value = interaction.options.getInteger("value", true);

  db.prepare(
    `INSERT INTO ModuleWeights (guild_id, module_name, weight, is_enabled)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(guild_id, module_name)
     DO UPDATE SET weight = ?`,
  ).run(interaction.guildId, moduleName, value, value);
  invalidateCache();

  clog(
    console.log,
    `${LOG_TAG} Module "${moduleName}" weight → ${value} by <@${interaction.user.id}>`,
  );

  await replyEphemeral(interaction, lang, "reply.config.modules.weight", { moduleName, value });
}

/**
 * /config modules critical
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function setModuleCritical(interaction, db, lang) {
  const moduleName = interaction.options.getString("target_module", true);
  const isCritical = interaction.options.getBoolean("is_critical", true);

  const existing = db
    .prepare("SELECT weight, is_enabled FROM ModuleWeights WHERE guild_id = ? AND module_name = ?")
    .get(interaction.guildId, moduleName);

  const weight = existing ? existing.weight : 0;
  const isEnabled = existing ? existing.is_enabled : 1;

  db.prepare(
    `INSERT INTO ModuleWeights (guild_id, module_name, weight, is_critical, is_enabled)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(guild_id, module_name)
     DO UPDATE SET is_critical = ?`,
  ).run(interaction.guildId, moduleName, weight, isCritical ? 1 : 0, isEnabled, isCritical ? 1 : 0);
  invalidateCache();

  clog(
    console.log,
    `${LOG_TAG} Module "${moduleName}" critical → ${isCritical ? "ON" : "OFF"} by <@${interaction.user.id}>`,
  );

  await replyEphemeral(interaction, lang, "reply.config.modules.critical", {
    moduleName,
    isCritical: t(lang, isCritical ? "status.yesInstantBan" : "status.no"),
  });
}
