import { resolveInteractionLang } from "../../core/locale.js";
import { replyUnknownSubcommand } from "../../utils/reply.js";
import { toggleModule, setModuleWeight, setModuleCritical } from "./modules.js";
import { assignThreshold } from "./thresholds.js";
import { createRegexRule, listRegexRules, editRegexRule, deleteRegexRule } from "./regex.js";
import { setHoneypotChannel, setLogChannel } from "./channels.js";
import { setHoneypotAction, setHoneypotDuration } from "./honeypot.js";
import { updateUserWhitelist, updateRoleWhitelist, listWhitelist } from "./whitelist.js";
import { showConfigView } from "./view.js";
import { setBrandAvatar, setBrandBanner, resetBranding } from "./branding.js";

/**
 * Dispatch table keyed by "<group>:<subcommand>".
 * @type {Record<string, (interaction: import('discord.js').ChatInputCommandInteraction, db: import('better-sqlite3').Database, lang: string) => Promise<void>>}
 */
export const configRoutes = {
  "modules:toggle": toggleModule,
  "modules:weight": setModuleWeight,
  "modules:critical": setModuleCritical,
  "thresholds:assign": assignThreshold,
  "regex:create": createRegexRule,
  "regex:list": listRegexRules,
  "regex:edit": editRegexRule,
  "regex:delete": deleteRegexRule,
  "honeypot:set": setHoneypotChannel,
  "honeypot:action": setHoneypotAction,
  "honeypot:duration": setHoneypotDuration,
  "logchannel:set": setLogChannel,
  "mention-whitelist:user": updateUserWhitelist,
  "mention-whitelist:role": updateRoleWhitelist,
  "mention-whitelist:list": listWhitelist,
  "branding:avatar": setBrandAvatar,
  "branding:banner": setBrandBanner,
  "branding:reset": resetBranding,
  ":view": showConfigView,
};

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleConfigCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const group = interaction.options.getSubcommandGroup(false) ?? "";
  const subcommand = interaction.options.getSubcommand();

  const handler = configRoutes[`${group}:${subcommand}`];
  if (!handler) {
    await replyUnknownSubcommand(interaction, lang);
    return;
  }

  await handler(interaction, db, lang);
}
