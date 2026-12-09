import { MessageFlags } from "discord.js";
import { t, resolveInteractionLang } from "../core/locale.js";

/**
 * @param {import('discord.js').CommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleHelpCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const { EmbedBuilder, version: djsVersion } = await import("discord.js");
  const { version } = await import("../config/config.js");

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(t(lang, "embed.help.title"))
    .setDescription(t(lang, "embed.help.description"))
    .addFields(
      {
        name: t(lang, "embed.help.version"),
        value: `**EXIA v${version}** (discord.js v${djsVersion})`,
        inline: false,
      },
      {
        name: t(lang, "embed.help.commands"),
        value: t(lang, "embed.help.commandsValue"),
        inline: false,
      },
      { name: t(lang, "embed.help.docs"), value: t(lang, "embed.help.docsValue"), inline: false },
    )
    .setFooter({ text: t(lang, "embed.help.footer", { version }) });

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
