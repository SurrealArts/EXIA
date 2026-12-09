import { MessageFlags } from "discord.js";
import { clog } from "../utils/clog.js";
import { t, resolveInteractionLang } from "../core/locale.js";
import { invalidateCache } from "../utils/queryCache.js";
import { replyEphemeral, replyUnknownSubcommand } from "../utils/reply.js";

const LOG_TAG = "[src/handlers/actions.js]";

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleActionsCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === "appeal") {
    const message = interaction.options.getString("message", true);

    db.prepare(
      `INSERT INTO GuildConfiguration (guild_id, appeal_link)
       VALUES (?, ?)
       ON CONFLICT(guild_id)
        DO UPDATE SET appeal_link = ?`,
    ).run(interaction.guildId, message, message);
    invalidateCache();

    await replyEphemeral(interaction, lang, "reply.actions.appeal");
    return;
  }

  if (subcommand === "rejoin") {
    const link = interaction.options.getString("link", true);

    db.prepare(
      `INSERT INTO GuildConfiguration (guild_id, rejoin_link)
       VALUES (?, ?)
       ON CONFLICT(guild_id)
        DO UPDATE SET rejoin_link = ?`,
    ).run(interaction.guildId, link, link);
    invalidateCache();

    await replyEphemeral(interaction, lang, "reply.actions.rejoin");
    return;
  }

  if (subcommand === "ban") {
    const user = interaction.options.getUser("user", true);
    const hours = interaction.options.getInteger("delete_past") || 0;
    const deleteSeconds = Math.min(hours * 3600, 604_800);

    if (!interaction.memberPermissions?.has("BanMembers")) {
      await replyEphemeral(interaction, lang, "reply.actions.ban.noPermission");
      return;
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    if (member) {
      await member.ban({
        deleteMessageSeconds: deleteSeconds,
        reason: `Banned by ${interaction.user.tag}`,
      });
    }

    clog(
      console.log,
      `${LOG_TAG} <@${user.id}> banned by <@${interaction.user.id}>${hours > 0 ? `, delete ${hours}h` : ""}`,
    );

    const hoursSuffix = hours > 0 ? t(lang, "reply.actions.ban.hoursSuffix", { hours }) : "";
    await replyEphemeral(interaction, lang, "reply.actions.ban.success", {
      userTag: user.tag,
      hoursSuffix,
    });
    return;
  }

  if (subcommand === "refresh") {
    const { auditAndTrackProfile } = await import("../modules/userProfile.js");
    const { enqueue } = await import("../utils/telemetryQueue.js");

    const members = interaction.guild.members.cache;

    if (members.size === 0) {
      await replyEphemeral(interaction, lang, "reply.actions.refresh.none");
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const mod = db
      .prepare(
        "SELECT is_enabled FROM ModuleWeights WHERE guild_id = ? AND module_name = 'user_profile'",
      )
      .get(interaction.guildId);

    const profileEnabled = mod && mod.is_enabled === 1;

    let flagged = 0;
    let cleared = 0;

    for (const [, member] of members) {
      if (member.user.bot) {
        continue;
      }

      const profile = auditAndTrackProfile(member, lang, interaction.guildId);
      if (profile.state === "new" && profileEnabled) {
        flagged++;
        enqueue(
          "flag",
          interaction.guildId,
          `${LOG_TAG} ${t(lang, "telemetry.flag.refresh", { user: member.user.tag, userId: member.id, reasons: profile.reasons.join(", "), multiplier: profile.multiplier })}`,
        );
      } else if (profile.state === "cleared") {
        cleared++;
        enqueue(
          "flag",
          interaction.guildId,
          t(lang, "reply.flag.cleared", {
            userId: member.id,
            reasons: profile.reasons.join("; "),
          }),
        );
      }
    }

    clog(
      console.log,
      `${LOG_TAG} Manual refresh: scanned ${members.size} members, flagged ${flagged} with multipliers, cleared ${cleared} (by <@${interaction.user.id}>)`,
    );

    await interaction.editReply(
      t(lang, "reply.actions.refresh.complete", { count: members.size, flagged }),
    );
    return;
  }

  await replyUnknownSubcommand(interaction, lang);
}
