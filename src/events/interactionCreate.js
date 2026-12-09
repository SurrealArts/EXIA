import { getDatabase } from "../core/database.js";
import { clog } from "../utils/clog.js";
import { resolveInteractionLang } from "../core/locale.js";
import { handleAutocomplete } from "../handlers/autocomplete.js";
import { handleConfigCommand } from "../handlers/config/index.js";
import { handleActionsCommand } from "../handlers/actions.js";
import { handleProfilesCommand } from "../handlers/profiles.js";
import { handleRaidCommand } from "../handlers/raid.js";
import { handleDebugCommand } from "../handlers/debug.js";
import { handleHelpCommand } from "../handlers/help.js";
import { handleLanguageCommand } from "../commands/language.js";
import { replyEphemeral } from "../utils/reply.js";

const LOG_TAG = "[src/events/interactionCreate.js]";

/**
 * Handler for each command in src/commands/index.js, keyed by command name.
 * @type {Record<string, (interaction: import('discord.js').ChatInputCommandInteraction, db: import('better-sqlite3').Database) => Promise<void>>}
 */
export const commandHandlers = {
  config: handleConfigCommand,
  actions: handleActionsCommand,
  profiles: handleProfilesCommand,
  raid: handleRaidCommand,
  debug: handleDebugCommand,
  help: handleHelpCommand,
  language: handleLanguageCommand,
};

/**
 * @param {import('discord.js').Interaction} interaction
 */
export default async function handleInteractionCreate(interaction) {
  if (interaction.isAutocomplete()) {
    await handleAutocomplete(interaction);
    return;
  }

  if (!interaction.isChatInputCommand()) {
    return;
  }

  const group = interaction.options.getSubcommandGroup(false);
  const sub = interaction.options.getSubcommand(false);
  const fullCmd = sub
    ? `${interaction.commandName}${group ? ` ${group}` : ""} ${sub}`
    : interaction.commandName;
  clog(
    console.log,
    `${LOG_TAG} <@${interaction.user.id}> ran /${fullCmd} in guild ${interaction.guildId}`,
  );

  const db = getDatabase();
  const handler = commandHandlers[interaction.commandName];

  if (!handler) {
    const lang = resolveInteractionLang(interaction, db, interaction.guildId);
    await replyEphemeral(interaction, lang, "reply.unknownCommand");
    return;
  }

  await handler(interaction, db);
}
