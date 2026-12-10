import { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } from "discord.js";
import { t, localizations, getAvailableLanguages } from "../core/locale.js";
import { clog } from "../utils/clog.js";
import { invalidateCache } from "../utils/queryCache.js";

const LOG_TAG = "[src/commands/language.js]";

/**
 * Discord allows at most 25 choices on one option. A 26th locale file would
 * make command registration fail, so extra languages are dropped with a clear
 * error in the logs.
 */
export const MAX_LANGUAGE_CHOICES = 25;

/**
 * Sort choices the same way every start: English first, then by locale value.
 * The drop order is then predictable when there are too many locales.
 * @param {{value: string}} a
 * @param {{value: string}} b
 */
function compareLanguages(a, b) {
  if (a.value === "en") {
    return -1;
  }
  if (b.value === "en") {
    return 1;
  }
  return a.value.localeCompare(b.value);
}

/**
 * Build the /language choices for a list of available languages.
 * @param {{value: string, name: string, nameLocalizations: Record<string, string>}[]} languages
 * @returns {{name: string, value: string, name_localizations: Record<string, string>}[]}
 */
export function buildLanguageChoices(languages) {
  const sorted = [...languages].sort(compareLanguages);

  if (sorted.length > MAX_LANGUAGE_CHOICES) {
    const dropped = sorted
      .slice(MAX_LANGUAGE_CHOICES)
      .map((language) => language.value)
      .join(", ");
    clog(
      console.error,
      `${LOG_TAG} ${sorted.length} locales but Discord allows ${MAX_LANGUAGE_CHOICES} /language choices — dropped: ${dropped}`,
    );
  }

  return sorted.slice(0, MAX_LANGUAGE_CHOICES).map((language) => ({
    name: language.name,
    value: language.value,
    name_localizations: language.nameLocalizations,
  }));
}

const languageChoices = buildLanguageChoices(getAvailableLanguages());

export const languageCommand = new SlashCommandBuilder()
  .setName("language")
  .setDescription(t("en", "command.language.description"))
  .setDescriptionLocalizations(localizations("command.language.description"))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption((opt) =>
    opt
      .setName("language")
      .setDescription(t("en", "command.language.options.language.description"))
      .setDescriptionLocalizations(localizations("command.language.options.language.description"))
      .setRequired(true)
      .addChoices(...languageChoices),
  );

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleLanguageCommand(interaction, db) {
  const lang = interaction.options.getString("language", true);
  const language = getAvailableLanguages().find((entry) => entry.value === lang);

  if (!language) {
    clog(
      console.warn,
      `${LOG_TAG} Guild ${interaction.guildId} asked for language "${lang}" but no locale file exists`,
    );
    await interaction.reply({
      content: t("en", "reply.language.invalid"),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  db.prepare(
    `INSERT INTO GuildConfiguration (guild_id, language)
     VALUES (?, ?)
     ON CONFLICT(guild_id) DO UPDATE SET language = ?`,
  ).run(interaction.guildId, lang, lang);

  invalidateCache();

  clog(
    console.log,
    `${LOG_TAG} Guild ${interaction.guildId} language set to "${lang}" by <@${interaction.user.id}>`,
  );

  await interaction.reply({
    content: t(lang, "reply.language.set", { language: language.nativeName }),
    flags: MessageFlags.Ephemeral,
  });
}
