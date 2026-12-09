import { getDatabase } from "../core/database.js";

/**
 * @param {import('discord.js').AutocompleteInteraction} interaction
 */
export async function handleAutocomplete(interaction) {
  const db = getDatabase();
  const focused = interaction.options.getFocused(true);

  if (interaction.commandName === "profiles") {
    const sub = interaction.options.getSubcommand();
    if (sub === "apply" || sub === "remove") {
      const profiles = db
        .prepare(
          "SELECT profile_name FROM ConfigProfiles WHERE guild_id = ? AND profile_name LIKE ?",
        )
        .all(interaction.guildId, `%${focused.value}%`);

      await interaction.respond(
        profiles.map((p) => ({ name: p.profile_name, value: p.profile_name })).slice(0, 25),
      );
      return;
    }
  }

  if (interaction.commandName === "config") {
    const group = interaction.options.getSubcommandGroup();
    const sub = interaction.options.getSubcommand();
    if (group === "regex" && (sub === "edit" || sub === "delete")) {
      const rules = db
        .prepare(
          "SELECT rule_identifier FROM RegexRules WHERE guild_id = ? AND rule_identifier LIKE ?",
        )
        .all(interaction.guildId, `%${focused.value}%`);

      await interaction.respond(
        rules.map((r) => ({ name: r.rule_identifier, value: r.rule_identifier })).slice(0, 25),
      );
      return;
    }
  }

  await interaction.respond([]);
}
