import { MessageFlags } from "discord.js";
import { clog } from "../../utils/clog.js";
import { t } from "../../core/locale.js";
import { invalidateCache } from "../../utils/queryCache.js";
import { replyEphemeral } from "../../utils/reply.js";

const LOG_TAG = "[src/handlers/config/regex.js]";

/**
 * Build a labeled text-input modal for regex rules.
 * @param {string} customId
 * @param {string} title
 * @param {{ id: string, label: string, style: number, required: boolean, value?: string, maxLength?: number }[]} inputs
 */
async function buildRuleModal(customId, title, inputs) {
  const { ModalBuilder, TextInputBuilder, LabelBuilder } = await import("discord.js");

  const modal = new ModalBuilder().setCustomId(customId).setTitle(title);

  modal.addLabelComponents(
    ...inputs.map((input) => {
      const textInput = new TextInputBuilder()
        .setCustomId(input.id)
        .setStyle(input.style)
        .setRequired(input.required);

      if (input.value !== undefined) {
        textInput.setValue(input.value);
      }
      if (input.maxLength !== undefined) {
        textInput.setMaxLength(input.maxLength);
      }

      return new LabelBuilder().setLabel(input.label).setTextInputComponent(textInput);
    }),
  );

  return modal;
}

/**
 * /config regex create
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function createRegexRule(interaction, db, lang) {
  const { TextInputStyle } = await import("discord.js");

  const modal = await buildRuleModal(
    "regex_create_modal",
    t(lang, "reply.config.regex.create.modalTitle"),
    [
      {
        id: "rule_identifier",
        label: t(lang, "reply.config.regex.create.modal.ruleId.label"),
        style: TextInputStyle.Short,
        required: true,
        maxLength: 50,
      },
      {
        id: "pattern",
        label: t(lang, "reply.config.regex.create.modal.pattern.label"),
        style: TextInputStyle.Paragraph,
        required: true,
      },
      {
        id: "threat_weight",
        label: t(lang, "reply.config.regex.create.modal.weight.label"),
        style: TextInputStyle.Short,
        required: false,
      },
    ],
  );

  await interaction.showModal(modal);
}

/**
 * /config regex list
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function listRegexRules(interaction, db, lang) {
  const rules = db.prepare("SELECT * FROM RegexRules WHERE guild_id = ?").all(interaction.guildId);

  if (!rules.length) {
    await replyEphemeral(interaction, lang, "reply.config.regex.list.none");
    return;
  }

  const lines = rules.map((r, i) =>
    t(lang, "reply.config.regex.list.line", {
      index: i + 1,
      identifier: r.rule_identifier,
      weight: r.threat_weight,
      critical: r.is_critical === 1 ? t(lang, "status.yes") : t(lang, "status.no"),
    }),
  );

  await interaction.reply({ content: lines.join("\n"), flags: MessageFlags.Ephemeral });
}

/**
 * /config regex edit
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function editRegexRule(interaction, db, lang) {
  const identifier = interaction.options.getString("identifier", true);

  const rule = db
    .prepare("SELECT * FROM RegexRules WHERE guild_id = ? AND rule_identifier = ?")
    .get(interaction.guildId, identifier);

  if (!rule) {
    await replyEphemeral(interaction, lang, "reply.config.regex.edit.notFound", { identifier });
    return;
  }

  const { TextInputStyle } = await import("discord.js");

  const modal = await buildRuleModal(
    `regex_edit_modal_${identifier}`,
    t(lang, "reply.config.regex.edit.modalTitle", { identifier }),
    [
      {
        id: "pattern",
        label: t(lang, "reply.config.regex.edit.modal.pattern.label"),
        style: TextInputStyle.Paragraph,
        required: true,
        value: rule.pattern,
      },
      {
        id: "threat_weight",
        label: t(lang, "reply.config.regex.edit.modal.weight.label"),
        style: TextInputStyle.Short,
        required: false,
        value: String(rule.threat_weight),
      },
      {
        id: "is_critical",
        label: t(lang, "reply.config.regex.edit.modal.critical.label"),
        style: TextInputStyle.Short,
        required: false,
        value: rule.is_critical === 1 ? "yes" : "no",
      },
    ],
  );

  await interaction.showModal(modal);
}

/**
 * /config regex delete
 * @param {import('discord.js').ChatInputCommandInteraction} interaction
 * @param {import('better-sqlite3').Database} db
 * @param {string} lang
 */
export async function deleteRegexRule(interaction, db, lang) {
  const identifier = interaction.options.getString("identifier", true);

  const result = db
    .prepare("DELETE FROM RegexRules WHERE guild_id = ? AND rule_identifier = ?")
    .run(interaction.guildId, identifier);
  invalidateCache();

  if (result.changes === 0) {
    await replyEphemeral(interaction, lang, "reply.config.regex.delete.notFound", { identifier });
    return;
  }

  await replyEphemeral(interaction, lang, "reply.config.regex.delete.success", { identifier });

  clog(console.log, `${LOG_TAG} Regex rule "${identifier}" deleted by <@${interaction.user.id}>`);
}
