import { SlashCommandBuilder, PermissionFlagsBits } from "discord.js";
import { t, localizations } from "../core/locale.js";

export const debugCommand = new SlashCommandBuilder()
  .setName("debug")
  .setDescription(t("en", "command.debug.description"))
  .setDescriptionLocalizations(localizations("command.debug.description"))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);
