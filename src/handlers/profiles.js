import { MessageFlags } from "discord.js";
import { clog } from "../utils/clog.js";
import { t, resolveInteractionLang } from "../core/locale.js";
import { invalidateCache } from "../utils/queryCache.js";
import { snapshotConfig, restoreConfig } from "../utils/configSnapshot.js";
import { replyEphemeral, replyUnknownSubcommand } from "../utils/reply.js";

const LOG_TAG = "[src/handlers/profiles.js]";

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleProfilesCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const subcommand = interaction.options.getSubcommand();

  // /profiles list
  if (subcommand === "list") {
    const profiles = db
      .prepare(
        "SELECT profile_name, is_locked FROM ConfigProfiles WHERE guild_id = ? ORDER BY is_locked DESC, profile_name",
      )
      .all(interaction.guildId);

    const active = db
      .prepare("SELECT active_profile FROM GuildConfiguration WHERE guild_id = ?")
      .get(interaction.guildId);

    const { EmbedBuilder } = await import("discord.js");
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(t(lang, "embed.profiles.list.title"))
      .setDescription(
        profiles.length > 0
          ? profiles
              .map((p) => {
                const name = p.profile_name;
                const marker = name === active?.active_profile ? "📌 " : "";
                const lock = p.is_locked ? " 🔒" : "";
                return `${marker}**${name}**${lock}`;
              })
              .join("\n")
          : t(lang, "embed.profiles.list.empty"),
      );

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return;
  }

  // /profiles current
  if (subcommand === "current") {
    const active = db
      .prepare("SELECT active_profile FROM GuildConfiguration WHERE guild_id = ?")
      .get(interaction.guildId);

    await replyEphemeral(interaction, lang, "reply.profiles.current", {
      profileName: active?.active_profile || "Standard",
    });
    return;
  }

  // /profiles create <name>
  if (subcommand === "create") {
    const name = interaction.options.getString("name", true);

    const existing = db
      .prepare("SELECT profile_name FROM ConfigProfiles WHERE guild_id = ? AND profile_name = ?")
      .get(interaction.guildId, name);

    if (existing) {
      await replyEphemeral(interaction, lang, "reply.profiles.create.exists", { name });
      return;
    }

    const data = snapshotConfig(db, interaction.guildId);
    db.prepare(
      `INSERT INTO ConfigProfiles (guild_id, profile_name, profile_data, is_locked)
       VALUES (?, ?, ?, 0)`,
    ).run(interaction.guildId, name, JSON.stringify(data));
    invalidateCache();

    clog(console.log, `${LOG_TAG} Profile "${name}" created by <@${interaction.user.id}>`);

    await replyEphemeral(interaction, lang, "reply.profiles.create.success", { name });
    return;
  }

  // /profiles apply <name>
  if (subcommand === "apply") {
    const name = interaction.options.getString("name", true);

    if (name === "Standard") {
      const { applyStandardProfile } = await import("../core/database.js");
      applyStandardProfile(interaction.guildId);
    } else {
      const row = db
        .prepare("SELECT profile_data FROM ConfigProfiles WHERE guild_id = ? AND profile_name = ?")
        .get(interaction.guildId, name);

      if (!row) {
        await replyEphemeral(interaction, lang, "reply.profiles.apply.notFound", { name });
        return;
      }

      const data = JSON.parse(row.profile_data);
      restoreConfig(db, interaction.guildId, data);
    }

    db.prepare(
      `INSERT INTO GuildConfiguration (guild_id, active_profile)
       VALUES (?, ?)
       ON CONFLICT(guild_id) DO UPDATE SET active_profile = ?`,
    ).run(interaction.guildId, name, name);
    invalidateCache();

    clog(console.log, `${LOG_TAG} Profile "${name}" applied by <@${interaction.user.id}>`);

    await replyEphemeral(interaction, lang, "reply.profiles.apply.success", { name });
    return;
  }

  // /profiles export
  if (subcommand === "export") {
    const data = snapshotConfig(db, interaction.guildId);
    const encoded = Buffer.from(JSON.stringify(data), "utf8").toString("base64");

    await interaction.reply({
      content: `\`\`\`\n${encoded}\n\`\`\``,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // /profiles import <encoded>
  if (subcommand === "import") {
    const encoded = interaction.options.getString("encoded", true);

    let data;
    try {
      const json = Buffer.from(encoded, "base64").toString("utf8");
      data = JSON.parse(json);
    } catch {
      await replyEphemeral(interaction, lang, "reply.profiles.import.invalid");
      return;
    }

    const { EmbedBuilder } = await import("discord.js");
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(t(lang, "embed.profiles.import.title"))
      .setDescription(
        t(lang, "embed.profiles.import.description", {
          modules: data.modules?.length || 0,
          thresholds: data.thresholds?.length || 0,
          regex: data.regex?.length || 0,
        }),
      );

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return;
  }

  // /profiles remove <name>
  if (subcommand === "remove") {
    const name = interaction.options.getString("name", true);

    const row = db
      .prepare("SELECT is_locked FROM ConfigProfiles WHERE guild_id = ? AND profile_name = ?")
      .get(interaction.guildId, name);

    if (!row) {
      await replyEphemeral(interaction, lang, "reply.profiles.remove.notFound", { name });
      return;
    }

    if (row.is_locked) {
      await replyEphemeral(interaction, lang, "reply.profiles.remove.locked", { name });
      return;
    }

    db.prepare("DELETE FROM ConfigProfiles WHERE guild_id = ? AND profile_name = ?").run(
      interaction.guildId,
      name,
    );
    invalidateCache();

    const active = db
      .prepare("SELECT active_profile FROM GuildConfiguration WHERE guild_id = ?")
      .get(interaction.guildId);

    if (active?.active_profile === name) {
      db.prepare("UPDATE GuildConfiguration SET active_profile = NULL WHERE guild_id = ?").run(
        interaction.guildId,
      );
    }
    invalidateCache();

    clog(console.log, `${LOG_TAG} Profile "${name}" removed by <@${interaction.user.id}>`);

    await replyEphemeral(interaction, lang, "reply.profiles.remove.success", { name });
    return;
  }

  await replyUnknownSubcommand(interaction, lang);
}
