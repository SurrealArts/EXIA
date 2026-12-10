import { MessageFlags } from "discord.js";
import { t } from "../../core/locale.js";
import { MODULE_NAMES } from "../../core/database.js";
import { resolveHoneypotAction, resolveHoneypotTimeoutMs } from "../../modules/honeypotTrap.js";

/**
 * Build the three inline fields describing a module's status, weight and critical flag.
 * @param {string} lang
 * @param {string} name
 * @param {string} statusEmoji
 * @param {string|number} weightDisplay
 * @param {string} critLabel
 */
function weightModuleFields(lang, name, statusEmoji, weightDisplay, critLabel) {
  return [
    { name: `${statusEmoji} ${name}`, value: "** **", inline: true },
    {
      name: t(lang, "embed.config.modules.weightLabel"),
      value: `\`${weightDisplay}\``,
      inline: true,
    },
    {
      name: t(lang, "embed.config.modules.criticalLabel"),
      value: `\`${critLabel}\``,
      inline: true,
    },
  ];
}

/**
 * Build one field triple per known module, including ones with no stored row.
 * @param {string} lang
 * @param {object[]} modules
 * @param {object[]} regex
 */
function buildModuleFields(lang, modules, regex) {
  const moduleMap = {};
  for (const m of modules) {
    moduleMap[m.module_name] = m;
  }

  return MODULE_NAMES.flatMap((name) => {
    const m = moduleMap[name];
    if (!m) {
      return [
        {
          name: "❌ " + name,
          value: `\`${t(lang, "embed.config.modules.absent")}\``,
          inline: true,
        },
        { name: t(lang, "embed.config.modules.weightLabel"), value: "`0`", inline: true },
        {
          name: t(lang, "embed.config.modules.criticalLabel"),
          value: `\`${t(lang, "embed.config.modules.no")}\``,
          inline: true,
        },
      ];
    }

    const statusEmoji = m.is_enabled === 1 ? "✅" : "❌";
    const critLabel =
      m.is_critical === 1
        ? t(lang, "embed.config.modules.yesCritical")
        : t(lang, "embed.config.modules.no");

    if (name === "regex") {
      const ruleWeights = regex.map((r) => r.threat_weight);
      const weightDisplay =
        ruleWeights.length > 0
          ? `${Math.min(...ruleWeights)}~${Math.max(...ruleWeights)}`
          : t(lang, "embed.config.modules.navValue");
      return weightModuleFields(lang, m.module_name, statusEmoji, weightDisplay, critLabel);
    }

    if (name === "user_profile") {
      return [
        {
          name: `${statusEmoji} ${m.module_name}`,
          value: t(lang, "embed.config.modules.multiplier"),
          inline: true,
        },
        {
          name: t(lang, "embed.config.modules.tiers"),
          value: t(lang, "embed.config.modules.tiers.value"),
          inline: true,
        },
        {
          name: t(lang, "embed.config.modules.criticalLabel"),
          value: `\`${critLabel}\``,
          inline: true,
        },
      ];
    }

    if (name === "mention_guard") {
      const weightDisplay = `${m.weight * 3}~${m.weight * 5}`;
      return weightModuleFields(lang, m.module_name, statusEmoji, weightDisplay, critLabel);
    }

    return weightModuleFields(lang, m.module_name, statusEmoji, m.weight, critLabel);
  });
}

/**
 * Render the mention whitelist summary used in the /config view embed.
 * @param {import('better-sqlite3').Database} db
 * @param {string} guildId
 * @param {string} lang
 */
function buildWhitelistField(db, guildId, lang) {
  const wlUsers = db
    .prepare("SELECT user_id FROM MentionUserWhitelist WHERE guild_id = ? ORDER BY user_id")
    .all(guildId);
  const wlRoles = db
    .prepare("SELECT role_id FROM MentionRoleWhitelist WHERE guild_id = ? ORDER BY role_id")
    .all(guildId);

  const userDisplay =
    wlUsers.length > 0
      ? wlUsers.map((r) => `<@${r.user_id}>`).join(", ")
      : t(lang, "embed.config.mentionWhitelist.none");
  const roleDisplay =
    wlRoles.length > 0
      ? wlRoles.map((r) => `<@&${r.role_id}>`).join(", ")
      : t(lang, "embed.config.mentionWhitelist.none");

  return `${t(lang, "embed.config.mentionWhitelist.users", { users: userDisplay })}\n${t(lang, "embed.config.mentionWhitelist.roles", { roles: roleDisplay })}`;
}

/**
 * Render the pressure-to-action map for the /config view embed.
 * @param {object[]} thresholds
 * @param {string} lang
 */
function buildPressureMapField(thresholds, lang) {
  if (thresholds.length === 0) {
    return t(lang, "embed.config.pressureMap.none");
  }

  const lines = [];
  const firstP = thresholds[0].pressure ?? 25;
  if (firstP > 0) {
    lines.push(t(lang, "embed.config.pressureMap.noAction", { start: 0, end: firstP - 1 }));
  }

  for (let i = 0; i < thresholds.length; i++) {
    const th = thresholds[i];
    const p = th.pressure ?? 25;
    const next = i < thresholds.length - 1 ? (thresholds[i + 1].pressure ?? 25) - 1 : null;

    if (next !== null) {
      lines.push(
        t(lang, "embed.config.pressureMap.actionRange", {
          start: p,
          end: next,
          action: th.action,
        }),
      );
    } else {
      lines.push(t(lang, "embed.config.pressureMap.actionPlus", { start: p, action: th.action }));
    }
  }

  return lines.join("\n");
}

/**
 * /config view
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function showConfigView(interaction, db, lang) {
  const { EmbedBuilder } = await import("discord.js");

  const config = db
    .prepare("SELECT * FROM GuildConfiguration WHERE guild_id = ?")
    .get(interaction.guildId);

  const modules = db
    .prepare("SELECT * FROM ModuleWeights WHERE guild_id = ?")
    .all(interaction.guildId);

  const thresholds = db
    .prepare("SELECT * FROM ThresholdActions WHERE guild_id = ? ORDER BY pressure_tier")
    .all(interaction.guildId);

  const regex = db.prepare("SELECT * FROM RegexRules WHERE guild_id = ?").all(interaction.guildId);

  const activeProfile = db
    .prepare("SELECT active_profile FROM GuildConfiguration WHERE guild_id = ?")
    .get(interaction.guildId);

  const honeyAction = resolveHoneypotAction(config);
  const honeyActionLabel =
    t(lang, "command.config.honeypot.action.options.action.choices." + honeyAction) +
    (honeyAction === "timeout"
      ? ` (${Math.round(resolveHoneypotTimeoutMs(config) / 60_000)} min)`
      : "");

  const generalLines = [
    t(lang, "embed.config.general.logChannel", {
      channel: config?.log_channel_id
        ? `<#${config.log_channel_id}>`
        : t(lang, "embed.config.general.notSet"),
    }),
    t(lang, "embed.config.general.appealContact", {
      contact: config?.appeal_link || t(lang, "embed.config.general.notSet"),
    }),
    t(lang, "embed.config.general.rejoinLink", {
      link: config?.rejoin_link || t(lang, "embed.config.general.notSet"),
    }),
    t(lang, "embed.config.general.honeypot", {
      channel: config?.honeypot_channel_id
        ? `<#${config.honeypot_channel_id}>`
        : t(lang, "embed.config.general.notSet"),
    }),
    t(lang, "embed.config.general.honeypotAction", { action: honeyActionLabel }),
    t(lang, "embed.config.general.brandAvatar", {
      state: interaction.guild.members.me?.avatar
        ? t(lang, "embed.config.general.set")
        : t(lang, "embed.config.general.notSet"),
    }),
    t(lang, "embed.config.general.brandBanner", {
      state: interaction.guild.members.me?.banner
        ? t(lang, "embed.config.general.set")
        : t(lang, "embed.config.general.notSet"),
    }),
  ];

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(t(lang, "embed.config.title"))
    .setDescription(
      t(lang, "embed.config.guildProfile", {
        guildName: interaction.guild.name,
        profileName: activeProfile?.active_profile || "Standard",
      }),
    )
    .addFields(
      {
        name: t(lang, "embed.config.general"),
        value: generalLines.join("\n"),
      },
      {
        name: t(lang, "embed.config.modules"),
        value: "** **",
      },
      ...buildModuleFields(lang, modules, regex),
      {
        name: t(lang, "embed.config.thresholds"),
        value:
          thresholds.length > 0
            ? thresholds
                .map((th) =>
                  t(lang, "embed.config.thresholds.line", {
                    tier: th.pressure_tier,
                    pressure: th.pressure ?? 25,
                    action: th.action,
                    deleteSec: th.message_delete_seconds,
                  }),
                )
                .join("\n")
            : t(lang, "embed.config.thresholds.none"),
      },
      {
        name: t(lang, "embed.config.regexRules"),
        value:
          regex.length > 0
            ? regex
                .map((r) =>
                  t(lang, "embed.config.regexRules.line", {
                    identifier: r.rule_identifier,
                    pattern: r.pattern.length > 50 ? r.pattern.slice(0, 50) + "..." : r.pattern,
                    weight: r.threat_weight,
                  }),
                )
                .join("\n")
            : t(lang, "embed.config.regexRules.none"),
      },
      {
        name: t(lang, "embed.config.mentionWhitelist"),
        value: buildWhitelistField(db, interaction.guildId, lang),
      },
      {
        name: t(lang, "embed.config.pressureMap"),
        value: buildPressureMapField(thresholds, lang),
      },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
