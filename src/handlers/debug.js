import { MessageFlags } from "discord.js";
import { t, resolveInteractionLang } from "../core/locale.js";
import { MODULE_NAMES } from "../core/database.js";

/**
 * @param {import('discord.js').CommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleDebugCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const { EmbedBuilder, version: djsVersion } = await import("discord.js");
  const { version } = await import("../config/config.js");
  const { getAllPressureScores } = await import("../core/pressureEngine.js");
  const { getRaidStage } = await import("../modules/raidProtection.js");
  const { getQueueLength } = await import("../utils/telemetryQueue.js");

  const modules = db
    .prepare("SELECT * FROM ModuleWeights WHERE guild_id = ?")
    .all(interaction.guildId);

  const thresholds = db
    .prepare("SELECT * FROM ThresholdActions WHERE guild_id = ? ORDER BY pressure_tier")
    .all(interaction.guildId);

  const regex = db.prepare("SELECT * FROM RegexRules WHERE guild_id = ?").all(interaction.guildId);

  const config = db
    .prepare("SELECT * FROM GuildConfiguration WHERE guild_id = ?")
    .get(interaction.guildId);

  const activeProfile = db
    .prepare("SELECT active_profile FROM GuildConfiguration WHERE guild_id = ?")
    .get(interaction.guildId);

  const allPressure = getAllPressureScores().filter((p) => p.guildId === interaction.guildId);

  const raidStage = getRaidStage(interaction.guildId);
  const telemetryQueued = getQueueLength();
  const memberCount = interaction.guild.memberCount;
  const uptimeSec = process.uptime();

  const lines = [];

  lines.push(
    t(lang, "embed.debug.title"),
    t(lang, "embed.debug.profile", { profileName: activeProfile?.active_profile || "Standard" }),
    t(lang, "embed.debug.version", { version, djsVersion }),
    t(lang, "embed.debug.raid", {
      stage: raidStage,
      active:
        raidStage === 0 ? t(lang, "embed.debug.raid.inactive") : t(lang, "embed.debug.raid.active"),
    }),
    t(lang, "embed.debug.members", { count: memberCount }),
    t(lang, "embed.debug.queue", { count: telemetryQueued }),
    t(lang, "embed.debug.uptime", {
      hours: Math.floor(uptimeSec / 3600),
      minutes: Math.floor((uptimeSec % 3600) / 60),
    }),
    t(lang, "embed.debug.logChannel", {
      channel: config?.log_channel_id
        ? `<#${config.log_channel_id}>`
        : t(lang, "embed.debug.notSet"),
    }),
    t(lang, "embed.debug.honeypot", {
      channel: config?.honeypot_channel_id
        ? `<#${config.honeypot_channel_id}>`
        : t(lang, "embed.debug.notSet"),
    }),
    t(lang, "embed.debug.brandProfile", {
      avatar: interaction.guild.members.me?.avatar
        ? `${interaction.guild.members.me.avatar.slice(0, 8)}…`
        : t(lang, "embed.debug.notSet"),
      banner: interaction.guild.members.me?.banner
        ? `${interaction.guild.members.me.banner.slice(0, 8)}…`
        : t(lang, "embed.debug.notSet"),
    }),
    "",
  );

  const moduleMap = {};
  for (const m of modules) {
    moduleMap[m.module_name] = m;
  }

  lines.push(t(lang, "embed.debug.modules"));
  for (const name of MODULE_NAMES) {
    const m = moduleMap[name];
    if (!m) {
      lines.push(
        t(lang, "embed.debug.moduleLine.unknown", { name, weight: 0, critical: 0, enabled: 0 }),
      );
    } else if (name === "regex") {
      const ruleWeights = regex.map((r) => r.threat_weight);
      const weightDisplay =
        ruleWeights.length > 0 ? `${Math.min(...ruleWeights)}~${Math.max(...ruleWeights)}` : "0";
      lines.push(
        t(lang, "embed.debug.moduleLine.regex", {
          name: m.module_name,
          weightDisplay,
          critical: m.is_critical,
          enabled: m.is_enabled,
        }),
      );
    } else if (name === "user_profile") {
      lines.push(
        t(lang, "embed.debug.moduleLine.profile", {
          name: m.module_name,
          critical: m.is_critical,
          enabled: m.is_enabled,
        }),
      );
    } else if (name === "mention_guard") {
      const minPressure = m.weight * 3;
      const maxPressure = m.weight * 5;
      const weightDisplay = `${minPressure}~${maxPressure}p`;
      lines.push(
        t(lang, "embed.debug.moduleLine.regex", {
          name: m.module_name,
          weightDisplay,
          critical: m.is_critical,
          enabled: m.is_enabled,
        }),
      );
    } else {
      lines.push(
        t(lang, "embed.debug.moduleLine.normal", {
          name: m.module_name,
          weight: m.weight,
          critical: m.is_critical,
          enabled: m.is_enabled,
        }),
      );
    }
  }
  lines.push("");

  if (thresholds.length > 0) {
    lines.push(t(lang, "embed.debug.thresholds"));
    for (const th of thresholds) {
      lines.push(
        t(lang, "embed.debug.thresholdLine", {
          tier: th.pressure_tier,
          pressure: th.pressure,
          action: th.action,
          deleteSec: th.message_delete_seconds,
        }),
      );
    }
    lines.push("");
  }

  if (regex.length > 0) {
    lines.push(t(lang, "embed.debug.regexRules"));
    for (const r of regex) {
      lines.push(
        t(lang, "embed.debug.regexLine", {
          identifier: r.rule_identifier,
          weight: r.threat_weight,
          critical: r.is_critical,
        }),
      );
    }
    lines.push("");
  }

  if (allPressure.length > 0) {
    lines.push(t(lang, "embed.debug.pressureScores"));
    for (const p of allPressure) {
      const elapsed = Date.now() - p.lastUpdated;
      lines.push(
        t(lang, "embed.debug.pressureLine", {
          userId: p.userId,
          pressure: p.pressure,
          seconds: Math.floor(elapsed / 1000),
        }),
      );
    }
  } else {
    lines.push(t(lang, "embed.debug.pressureNone"));
  }

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setDescription(lines.join("\n"))
    .setFooter({ text: t(lang, "embed.debug.footer") });

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}
