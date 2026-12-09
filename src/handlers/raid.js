import { clog } from "../utils/clog.js";
import { t, resolveInteractionLang } from "../core/locale.js";
import { replyEphemeral, replyUnknownSubcommand } from "../utils/reply.js";

const LOG_TAG = "[src/handlers/raid.js]";

/**
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 */
export async function handleRaidCommand(interaction, db) {
  const lang = resolveInteractionLang(interaction, db, interaction.guildId);
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === "stage") {
    const stage = interaction.options.getInteger("stage", true);

    const { setRaidStage } = await import("../modules/raidProtection.js");
    const result = await setRaidStage(interaction.guild, stage, db);

    clog(
      console.log,
      `${LOG_TAG} Raid stage ${stage} set ${result ? "successfully" : "FAILED"} by <@${interaction.user.id}>`,
    );

    if (result) {
      await replyEphemeral(interaction, lang, "reply.raid.stage.success", { stage });
    } else {
      await replyEphemeral(interaction, lang, "reply.raid.stage.failed");
    }
    return;
  }

  if (subcommand === "status") {
    const { getRaidStage } = await import("../modules/raidProtection.js");
    const stage = getRaidStage(interaction.guildId);

    await replyEphemeral(interaction, lang, "reply.raid.status", {
      stage,
      inactive: stage === 0 ? t(lang, "reply.raid.status.inactive") : "",
    });
    return;
  }

  await replyUnknownSubcommand(interaction, lang);
}
