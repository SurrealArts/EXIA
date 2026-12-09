import { MessageFlags } from "discord.js";
import { t } from "../core/locale.js";

/**
 * Reply to an interaction with a localized, ephemeral message.
 * @param {import('discord.js').RepliableInteraction} interaction
 * @param {string} lang
 * @param {string} key
 * @param {Record<string, unknown>} [vars]
 */
export async function replyEphemeral(interaction, lang, key, vars) {
  await interaction.reply({ content: t(lang, key, vars), flags: MessageFlags.Ephemeral });
}

/**
 * Reply with the generic "unknown subcommand" notice.
 * @param {import('discord.js').RepliableInteraction} interaction
 * @param {string} lang
 */
export async function replyUnknownSubcommand(interaction, lang) {
  await replyEphemeral(interaction, lang, "reply.unknownSubcommand");
}
